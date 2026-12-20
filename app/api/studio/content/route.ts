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

function validContent(value: unknown): value is ContentBundle {
  if (!isRecord(value)
    || !isRecord(value.site)
    || !Array.isArray(value.projects)
    || !Array.isArray(value.postcards)
    || !Array.isArray(value.certifications)
    || !Array.isArray(value.codingProfiles)) {
    return false;
  }

  const site = value.site;
  const siteTextFields = ["name", "short", "tagline", "support", "email", "phone", "phoneDisplay", "city", "state", "resume"];
  if (!siteTextFields.every((field) => isText(site[field]))
    || !isStringArray(site.about, 20, 2000)
    || !isWebUrl(site.url)
    || !isWebUrl(site.github)
    || !isWebUrl(site.linkedin)
    || !isImagePath(site.photo)) return false;

  const projectIds = new Set<string>();
  const projectsAreValid = value.projects.length <= 100 && value.projects.every((project) => {
    if (!isRecord(project)
      || typeof project.id !== "string"
      || !/^[a-z0-9][a-z0-9-]{0,79}$/.test(project.id)
      || projectIds.has(project.id)
      || !isText(project.title, 200)
      || typeof project.category !== "string"
      || !CATEGORY_VALUES.has(project.category)
      || !isText(project.description, 2000)
      || !isStringArray(project.tags, 30, 80)
      || !isImagePath(project.image)
      || (project.imageAlt !== undefined && !isText(project.imageAlt, 300))
      || !isWebUrl(project.codeUrl)
      || (project.liveUrl !== undefined && !isWebUrl(project.liveUrl))) return false;
    projectIds.add(project.id);
    return true;
  });
  if (!projectsAreValid) return false;

  const postcardIds = new Set<string>();
  const postcardsAreValid = value.postcards.length <= 100 && value.postcards.every((album) => {
    if (!isRecord(album)
      || typeof album.id !== "string"
      || !/^[a-z0-9][a-z0-9-]{0,79}$/.test(album.id)
      || postcardIds.has(album.id)
      || !isText(album.month, 100)
      || !isText(album.title, 200)
      || (album.description !== undefined && !isText(album.description, 2000))
      || !isText(album.theme, 300)
      || !Array.isArray(album.images)
      || album.images.length > 50) return false;
    postcardIds.add(album.id);
    return album.images.every((photo) => isRecord(photo) && isImagePath(photo.src) && isText(photo.alt, 300));
  });
  if (!postcardsAreValid) return false;

  const certificateIds = new Set<string>();
  const certificationsAreValid = value.certifications.length <= 100 && value.certifications.every((certificate) => {
    if (!isRecord(certificate)
      || typeof certificate.id !== "string"
      || !/^[a-z0-9][a-z0-9-]{0,79}$/.test(certificate.id)
      || certificateIds.has(certificate.id)
      || !isText(certificate.title, 300)
      || !isText(certificate.issuer, 200)
      || !isText(certificate.issuedAt, 100)
      || !isText(certificate.image, 300)
      || (certificate.image !== "" && !isImagePath(certificate.image))) return false;
    certificateIds.add(certificate.id);
    return true;
  });
  if (!certificationsAreValid || value.codingProfiles.length !== CODING_PLATFORMS.size) return false;

  const profilePlatforms = new Set<string>();
  return value.codingProfiles.every((profile) => {
    if (!isRecord(profile)
      || typeof profile.platform !== "string"
      || !CODING_PLATFORMS.has(profile.platform)
      || profilePlatforms.has(profile.platform)
      || typeof profile.username !== "string"
      || profile.username.length > 80
      || (profile.username !== "" && !/^[a-zA-Z0-9._-]+$/.test(profile.username))) return false;
    profilePlatforms.add(profile.platform);
    return true;
  });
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
    return NextResponse.json({ error: "Some content is invalid. Check the fields and try again." }, { status: 400 });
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
