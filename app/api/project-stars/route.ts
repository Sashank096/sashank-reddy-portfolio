import { NextResponse } from "next/server";
import { projects } from "@/data/projects";

export const dynamic = "force-dynamic";

type GitHubRepository = { full_name: string; stargazers_count: number };

function parseGitHubRepository(value: string): { owner: string; name: string } | null {
  try {
    const url = new URL(value);
    if (url.hostname !== "github.com") return null;
    const [owner, name] = url.pathname.split("/").filter(Boolean);
    if (!owner || !name) return null;
    return { owner, name: name.replace(/\.git$/i, "") };
  } catch {
    return null;
  }
}

export async function GET() {
  const repositories = projects
    .map((project) => ({ id: project.id, repository: parseGitHubRepository(project.codeUrl) }))
    .filter((entry): entry is { id: string; repository: { owner: string; name: string } } => entry.repository !== null);
  const owner = repositories[0]?.repository.owner;
  if (!owner || repositories.some(({ repository }) => repository.owner.toLowerCase() !== owner.toLowerCase())) {
    return NextResponse.json({ stars: {}, error: "Project star counts could not be loaded." }, { status: 502 });
  }

  let response: Response;
  try {
    response = await fetch(`https://api.github.com/users/${encodeURIComponent(owner)}/repos?per_page=100&sort=updated`, {
      headers: {
        accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
      },
      next: { revalidate: 3600 },
    });
  } catch {
    return NextResponse.json(
      { stars: {}, error: "GitHub could not be reached; project stars are temporarily unavailable." },
      { status: 502, headers: { "Cache-Control": "public, s-maxage=1800, stale-while-revalidate=3600" } },
    );
  }
  if (!response.ok) {
    return NextResponse.json(
      { stars: {}, error: `GitHub returned HTTP ${response.status}; project stars are temporarily unavailable.` },
      { status: 502, headers: { "Cache-Control": "public, s-maxage=1800, stale-while-revalidate=3600" } },
    );
  }

  const payload: unknown = await response.json();
  if (!Array.isArray(payload)) {
    return NextResponse.json({ stars: {}, error: "GitHub returned an unexpected repository response." }, { status: 502 });
  }
  const stars = Object.fromEntries(repositories.flatMap(({ id, repository }) => {
    const match = payload.find((item): item is GitHubRepository => (
      typeof item === "object"
      && item !== null
      && "full_name" in item
      && typeof item.full_name === "string"
      && item.full_name.toLowerCase() === `${repository.owner}/${repository.name}`.toLowerCase()
      && "stargazers_count" in item
      && typeof item.stargazers_count === "number"
    ));
    return match ? [[id, match.stargazers_count]] : [];
  }));
  return NextResponse.json({ stars }, {
    headers: { "Cache-Control": "public, s-maxage=1800, stale-while-revalidate=3600" },
  });
}
