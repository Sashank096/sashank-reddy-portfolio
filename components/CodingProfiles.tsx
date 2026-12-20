"use client";

import { useEffect, useState } from "react";
import { codingProfiles, type CodingPlatform } from "@/data/portfolio-extras";

type Stat = { label: string; value: string | number };
type PlatformStats = {
  status: "ready" | "not-configured" | "unavailable";
  stats: Stat[];
  error?: string;
};
type StatsResponse = Partial<Record<CodingPlatform, PlatformStats>>;

const platformDetails: Record<CodingPlatform, { name: string; url: (username: string) => string; subtitle: string }> = {
  hackerrank: {
    name: "HackerRank",
    url: (username) => `https://www.hackerrank.com/profile/${encodeURIComponent(username)}`,
    subtitle: "Skills and challenge badges",
  },
  leetcode: {
    name: "LeetCode",
    url: (username) => `https://leetcode.com/u/${encodeURIComponent(username)}/`,
    subtitle: "Problem-solving progress",
  },
  codechef: {
    name: "CodeChef",
    url: (username) => `https://www.codechef.com/users/${encodeURIComponent(username)}`,
    subtitle: "Competitive programming profile",
  },
};

export default function CodingProfiles() {
  const [stats, setStats] = useState<StatsResponse>({});
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/platform-stats", { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("Live coding stats are temporarily unavailable.");
        setStats(await response.json() as StatsResponse);
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") return;
        setLoadError(error instanceof Error ? error.message : "Live coding stats are temporarily unavailable.");
      });
    return () => controller.abort();
  }, []);

  return (
    <div className="coding-profile-grid">
      {codingProfiles.map(({ platform, username }) => {
        const detail = platformDetails[platform];
        const result = stats[platform];
        return (
          <article className="coding-profile-card" key={platform}>
            <div className="coding-profile-heading">
              <div>
                <p className="section-eyebrow">CODING PROFILE</p>
                <h3>{detail.name}</h3>
              </div>
              <span className="coding-platform-mark" aria-hidden="true">{detail.name.slice(0, 1)}</span>
            </div>
            <p className="muted">{detail.subtitle}</p>
            {username ? (
              <a className="coding-profile-link" href={detail.url(username)} target="_blank" rel="noopener noreferrer">
                @{username} <span aria-hidden="true">↗</span>
              </a>
            ) : (
              <p className="coding-profile-pending">Add your username in Portfolio Studio.</p>
            )}
            {result?.status === "ready" && (
              <ul className="coding-stat-list">
                {result.stats.map((stat) => (
                  <li key={stat.label}><span>{stat.label}</span><strong>{stat.value.toLocaleString()}</strong></li>
                ))}
              </ul>
            )}
            {result?.status === "unavailable" && (
              <p className="coding-profile-error">{result.error}</p>
            )}
            {loadError && username && <p className="coding-profile-error">{loadError}</p>}
          </article>
        );
      })}
    </div>
  );
}
