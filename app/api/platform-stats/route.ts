import { NextResponse } from "next/server";
import { codingProfiles, type CodingPlatform } from "@/data/portfolio-extras";

export const dynamic = "force-dynamic";

type Stat = { label: string; value: string | number };
type PlatformResult = {
  status: "ready" | "not-configured" | "unavailable";
  stats: Stat[];
  error?: string;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isCount(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}

async function fetchLeetCode(username: string): Promise<Stat[]> {
  const response = await fetch("https://leetcode.com/graphql", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      query: `query userProblemsSolved($username: String!) {
        matchedUser(username: $username) {
          submitStats {
            acSubmissionNum { difficulty count }
          }
        }
      }`,
      variables: { username },
    }),
    next: { revalidate: 3600 },
  });
  if (!response.ok) throw new Error(`LeetCode returned HTTP ${response.status}.`);
  const body: unknown = await response.json();
  if (!isRecord(body) || !isRecord(body.data) || !isRecord(body.data.matchedUser)) {
    throw new Error("LeetCode did not return a profile for this username.");
  }
  const submitStats = body.data.matchedUser.submitStats;
  if (!isRecord(submitStats) || !Array.isArray(submitStats.acSubmissionNum)) {
    throw new Error("LeetCode returned an unexpected stats response.");
  }

  const counts = new Map<string, number>();
  for (const item of submitStats.acSubmissionNum) {
    if (isRecord(item) && typeof item.difficulty === "string" && isCount(item.count)) {
      counts.set(item.difficulty, item.count);
    }
  }
  if (!counts.has("All")) throw new Error("LeetCode did not include total solved problems.");
  return ["All", "Easy", "Medium", "Hard"].flatMap((difficulty) => {
    const count = counts.get(difficulty);
    return count === undefined ? [] : [{
      label: difficulty === "All" ? "Solved" : difficulty,
      value: count,
    }];
  });
}

function getHackerRankBadges(payload: unknown): Record<string, unknown>[] {
  if (Array.isArray(payload)) return payload.filter(isRecord);
  if (!isRecord(payload)) return [];
  for (const key of ["models", "data", "badges"]) {
    const value = payload[key];
    if (Array.isArray(value)) return value.filter(isRecord);
    if (isRecord(value)) {
      for (const nestedKey of ["models", "badges"]) {
        if (Array.isArray(value[nestedKey])) return (value[nestedKey] as unknown[]).filter(isRecord);
      }
    }
  }
  return [];
}

async function fetchHackerRank(username: string): Promise<Stat[]> {
  const response = await fetch(`https://www.hackerrank.com/rest/hackers/${encodeURIComponent(username)}/badges`, {
    headers: { accept: "application/json" },
    next: { revalidate: 3600 },
  });
  if (!response.ok) throw new Error(`HackerRank returned HTTP ${response.status}.`);
  const badges = getHackerRankBadges(await response.json());
  if (!badges.length) throw new Error("HackerRank did not return badge stats for this username.");
  const stars = badges.reduce((total, badge) => {
    const value = badge.stars ?? badge.badge_stars;
    return total + (isCount(value) ? value : 0);
  }, 0);
  return [
    { label: "Badges", value: badges.length },
    { label: "Badge stars", value: stars },
  ];
}

async function fetchCodeChef(username: string): Promise<Stat[]> {
  const response = await fetch(`https://codechef-api.vercel.app/handle/${encodeURIComponent(username)}`, {
    headers: { accept: "application/json" },
    next: { revalidate: 3600 },
  });
  if (!response.ok) throw new Error(`CodeChef stats service returned HTTP ${response.status}.`);
  const payload: unknown = await response.json();
  if (!isRecord(payload) || payload.success !== true) {
    throw new Error("CodeChef did not return stats for this username.");
  }

  const numericValue = (value: unknown): number | undefined => {
    if (isCount(value)) return value;
    if (typeof value === "string" && /^\d+$/.test(value)) return Number(value);
    return undefined;
  };
  const stats: Stat[] = [];
  const solved = numericValue(payload.fullySolved ?? payload.fully_solved);
  const rating = numericValue(payload.currentRating ?? payload.rating);
  const peakRating = numericValue(payload.highestRating ?? payload.highest_rating);
  if (solved !== undefined) stats.push({ label: "Solved", value: solved });
  if (rating !== undefined) stats.push({ label: "Rating", value: rating });
  if (peakRating !== undefined) stats.push({ label: "Peak rating", value: peakRating });
  if (typeof payload.stars === "string" && payload.stars.length <= 20) {
    stats.push({ label: "Stars", value: payload.stars });
  }
  if (!stats.length) throw new Error("CodeChef returned an unexpected stats response.");
  return stats;
}

const fetchers: Record<CodingPlatform, (username: string) => Promise<Stat[]>> = {
  hackerrank: fetchHackerRank,
  leetcode: fetchLeetCode,
  codechef: fetchCodeChef,
};

export async function GET() {
  const entries = await Promise.all(codingProfiles.map(async ({ platform, username }) => {
    if (!username.trim()) {
      return [platform, { status: "not-configured", stats: [] } satisfies PlatformResult] as const;
    }
    try {
      const stats = await fetchers[platform](username.trim());
      return [platform, { status: "ready", stats } satisfies PlatformResult] as const;
    } catch (error) {
      const message = error instanceof Error ? error.message : "Stats are temporarily unavailable.";
      return [platform, { status: "unavailable", stats: [], error: message } satisfies PlatformResult] as const;
    }
  }));
  return NextResponse.json(Object.fromEntries(entries), {
    headers: { "Cache-Control": "public, s-maxage=1800, stale-while-revalidate=3600" },
  });
}
