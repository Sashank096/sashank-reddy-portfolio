import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { NextResponse } from "next/server";
import { hasStudioSession, isStudioRequestAllowed, studioEnabled } from "@/lib/studio-auth";
import { commitStudioFiles, readStudioRepositoryFile, StudioGitHubError } from "@/lib/studio-github";

const DATA_DIR = join(process.cwd(), "data");
const CATEGORY_VALUES = new Set(["Web", "ML/AI", "Tools", "Other"]);

type ContentBundle = {
  site: Record<string, unknown>;
  projects: Record<string, unknown>[];
  postcards: Record<string, unknown>[];
  certifications: Record<string, unknown>[];
  codingProfiles: Record<string, unknown>[];
};
const CODING_PLATFORMS = new Set(["hackerrank", "leetcode", "codechef"]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isText(value: unknown, max = 5000): value is string {
  return typeof value === "string" && value.length <= max;
}

function isImagePath(value: unknown): value is string {
  return typeof value === "string"
    && value.startsWith("/images/")
    && !value.includes("..")
    && !value.includes("\\");
}

function isWebUrl(value: unknown): value is string {
  if (typeof value !== "string") return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

function isStringArray(value: unknown, maxItems: number, maxText: number): value is string[] {
  return Array.isArray(value) && value.length <= maxItems && value.every((item) => isText(item, maxText));
}

function contentValidationErrors(value: unknown): string[] {
  const errors: string[] = [];
  if (!isRecord(value)
    || !isRecord(value.site)
    || !Array.isArray(value.projects)
    || !Array.isArray(value.postcards)
    || !Array.isArray(value.certifications)
    || !Array.isArray(value.codingProfiles)) {
    return ["Content bundle is missing a required section."];
  }

  const site = value.site;
  const siteTextFields = ["name", "short", "tagline", "support", "email", "phone", "phoneDisplay", "city", "state", "resume"];
  for (const field of siteTextFields) {
    if (!isText(site[field])) errors.push(`Profile > ${field} must be text no longer than 5,000 characters.`);
  }
  if (!isStringArray(site.about, 20, 2000)) errors.push("Profile > about must contain up to 20 paragraphs, each no longer than 2,000 characters.");
  for (const field of ["url", "github", "linkedin"]) {
    if (!isWebUrl(site[field])) errors.push(`Profile > ${field} must be a valid HTTP or HTTPS URL.`);
  }
  if (!isImagePath(site.photo)) errors.push("Profile > photo must be an image path beginning with /images/.");

  const projectIds = new Set<string>();
  if (value.projects.length > 100) errors.push("Projects cannot contain more than 100 entries.");
  value.projects.forEach((project, index) => {
    const label = `Projects > ${index + 1}`;
    if (!isRecord(project)) {
      errors.push(`${label} must be an object.`);
      return;
    }
    if (typeof project.id !== "string" || !/^[a-z0-9][a-z0-9-]{0,79}$/.test(project.id)) errors.push(`${label} > URL slug may contain lowercase letters, numbers, and hyphens only.`);
    else if (projectIds.has(project.id)) errors.push(`${label} > URL slug must be unique.`);
    if (typeof project.id === "string") projectIds.add(project.id);
    if (!isText(project.title, 200)) errors.push(`${label} > title must be text no longer than 200 characters.`);
    if (typeof project.category !== "string" || !CATEGORY_VALUES.has(project.category)) errors.push(`${label} > category is invalid.`);
    if (!isText(project.description, 2000)) errors.push(`${label} > description must be text no longer than 2,000 characters.`);
    if (!isStringArray(project.tags, 30, 80)) errors.push(`${label} > technologies must contain up to 30 entries, each no longer than 80 characters.`);
    if (!isImagePath(project.image)) errors.push(`${label} > image must be an image path beginning with /images/.`);
    if (project.imageAlt !== undefined && !isText(project.imageAlt, 300)) errors.push(`${label} > image alt text must be no longer than 300 characters.`);
    if (!isWebUrl(project.codeUrl)) errors.push(`${label} > GitHub/code URL must be a valid HTTP or HTTPS URL.`);
    if (project.liveUrl !== undefined && project.liveUrl !== "" && !isWebUrl(project.liveUrl)) errors.push(`${label} > live URL must be a valid HTTP or HTTPS URL, or left blank.`);
  });
  if (errors.length) return errors;

  const postcardIds = new Set<string>();
  if (value.postcards.length > 100) errors.push("Postcards cannot contain more than 100 albums.");
  value.postcards.forEach((album, index) => {
    const label = `Postcards > ${index + 1}`;
    if (!isRecord(album)) {
      errors.push(`${label} must be an object.`);
      return;
    }
    if (typeof album.id !== "string" || !/^[a-z0-9][a-z0-9-]{0,79}$/.test(album.id)) errors.push(`${label} > ID may contain lowercase letters, numbers, and hyphens only.`);
    else if (postcardIds.has(album.id)) errors.push(`${label} > ID must be unique.`);
    if (typeof album.id === "string") postcardIds.add(album.id);
    if (!isText(album.month, 100)) errors.push(`${label} > date/occasion must be no longer than 100 characters.`);
    if (!isText(album.title, 200)) errors.push(`${label} > title must be no longer than 200 characters.`);
    if (album.description !== undefined && !isText(album.description, 2000)) errors.push(`${label} > description must be no longer than 2,000 characters.`);
    if (!isText(album.theme, 300)) errors.push(`${label} > theme is invalid.`);
    if (!Array.isArray(album.images) || album.images.length > 50) {
      errors.push(`${label} > photos must contain up to 50 images.`);
      return;
    }
    album.images.forEach((photo, photoIndex) => {
      if (!isRecord(photo) || !isImagePath(photo.src) || !isText(photo.alt, 300)) {
        errors.push(`${label} > photo ${photoIndex + 1} needs an /images/ path and alt text no longer than 300 characters.`);
      }
    });
  });
  if (errors.length) return errors;

  const certificateIds = new Set<string>();
  if (value.certifications.length > 100) errors.push("Credentials cannot contain more than 100 certificates.");
  value.certifications.forEach((certificate, index) => {
    const label = `Credentials > certificate ${index + 1}`;
    if (!isRecord(certificate)) {
      errors.push(`${label} must be an object.`);
      return;
    }
    if (typeof certificate.id !== "string" || !/^[a-z0-9][a-z0-9-]{0,79}$/.test(certificate.id)) errors.push(`${label} > ID may contain lowercase letters, numbers, and hyphens only.`);
    else if (certificateIds.has(certificate.id)) errors.push(`${label} > ID must be unique.`);
    if (typeof certificate.id === "string") certificateIds.add(certificate.id);
    if (!isText(certificate.title, 300)) errors.push(`${label} > name must be no longer than 300 characters.`);
    if (!isText(certificate.issuer, 200)) errors.push(`${label} > issuer must be no longer than 200 characters.`);
    if (!isText(certificate.issuedAt, 100)) errors.push(`${label} > issue date must be no longer than 100 characters.`);
    if (!isText(certificate.image, 300) || (certificate.image !== "" && !isImagePath(certificate.image))) errors.push(`${label} > image must be blank or an /images/ path.`);
  });
  if (value.codingProfiles.length !== CODING_PLATFORMS.size) errors.push("Coding profiles must include HackerRank, LeetCode, and CodeChef exactly once.");
  const profilePlatforms = new Set<string>();
  value.codingProfiles.forEach((profile, index) => {
    const label = `Credentials > coding profile ${index + 1}`;
    if (!isRecord(profile)
      || typeof profile.platform !== "string"
      || !CODING_PLATFORMS.has(profile.platform)
      || profilePlatforms.has(profile.platform)) {
      errors.push(`${label} has an invalid or duplicate platform.`);
      return;
    }
    profilePlatforms.add(profile.platform);
    if (typeof profile.username !== "string"
      || profile.username.length > 80
      || (profile.username !== "" && !/^[a-zA-Z0-9._-]+$/.test(profile.username))) {
      errors.push(`${label} > username may contain letters, numbers, dots, underscores, and hyphens only (up to 80 characters).`);
    }
  });
  return errors;
}

function validContent(value: unknown): value is ContentBundle {
  return contentValidationErrors(value).length === 0;
}

async function loadContent(): Promise<ContentBundle> {
  if (process.env.NODE_ENV !== "development") {
    const [site, projects, postcards, portfolioExtras] = await Promise.all([
      readStudioRepositoryFile("data/site.json"),
      readStudioRepositoryFile("data/projects.json"),
      readStudioRepositoryFile("data/postcards.json"),
      readStudioRepositoryFile("data/portfolio-extras.json"),
    ]);
    const extras = JSON.parse(portfolioExtras) as { certifications: Record<string, unknown>[]; codingProfiles: Record<string, unknown>[] };
    return {
      site: JSON.parse(site) as Record<string, unknown>,
      projects: JSON.parse(projects) as Record<string, unknown>[],
      postcards: JSON.parse(postcards) as Record<string, unknown>[],
      certifications: extras.certifications,
      codingProfiles: extras.codingProfiles,
    };
  }

  const [site, projects, postcards, portfolioExtras] = await Promise.all([
    readFile(join(DATA_DIR, "site.json"), "utf8"),
    readFile(join(DATA_DIR, "projects.json"), "utf8"),
    readFile(join(DATA_DIR, "postcards.json"), "utf8"),
    readFile(join(DATA_DIR, "portfolio-extras.json"), "utf8"),
  ]);
  const extras = JSON.parse(portfolioExtras) as { certifications: Record<string, unknown>[]; codingProfiles: Record<string, unknown>[] };
  return {
    site: JSON.parse(site) as Record<string, unknown>,
    projects: JSON.parse(projects) as Record<string, unknown>[],
    postcards: JSON.parse(postcards) as Record<string, unknown>[],
    certifications: extras.certifications,
    codingProfiles: extras.codingProfiles,
  };
}

export async function GET(request: Request) {
  if (!studioEnabled() || !isStudioRequestAllowed(request)) {
    return NextResponse.json({ error: "The studio is unavailable." }, { status: 404 });
  }
  if (!await hasStudioSession()) return NextResponse.json({ error: "Sign in to continue." }, { status: 401 });
  try {
    return NextResponse.json(await loadContent(), { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    if (error instanceof StudioGitHubError) {
      return NextResponse.json({ error: error.message }, { status: 502 });
    }
    throw error;
  }
}

export async function PUT(request: Request) {
  if (!studioEnabled() || !isStudioRequestAllowed(request)) {
    return NextResponse.json({ error: "The studio is unavailable." }, { status: 404 });
  }
  if (!await hasStudioSession()) return NextResponse.json({ error: "Sign in to continue." }, { status: 401 });
  const length = Number(request.headers.get("content-length") ?? 0);
  if (length > 500_000) return NextResponse.json({ error: "Content is too large to save." }, { status: 413 });

  const content: unknown = await request.json();
  if (!validContent(content)) {
    const validationErrors = contentValidationErrors(content);
    return NextResponse.json({
      error: `Some content is invalid: ${validationErrors.join(" ")}`,
    }, { status: 400 });
  }

  const { certifications, codingProfiles, ...coreContent } = content;
  const files = [
    { path: "data/site.json", content: `${JSON.stringify(coreContent.site, null, 2)}\n` },
    { path: "data/projects.json", content: `${JSON.stringify(coreContent.projects, null, 2)}\n` },
    { path: "data/postcards.json", content: `${JSON.stringify(coreContent.postcards, null, 2)}\n` },
    { path: "data/portfolio-extras.json", content: `${JSON.stringify({ certifications, codingProfiles }, null, 2)}\n` },
  ];

  if (process.env.NODE_ENV === "development") {
    await Promise.all(files.map((file) => writeFile(join(process.cwd(), file.path), file.content, "utf8")));
    return NextResponse.json({ saved: true, committed: false });
  }

  try {
    const commit = await commitStudioFiles(files, "Update portfolio content from Studio");
    return NextResponse.json({ saved: true, committed: true, commitUrl: commit.url });
  } catch (error) {
    if (error instanceof StudioGitHubError) {
      return NextResponse.json({ error: error.message }, { status: 502 });
    }
    throw error;
  }
}
