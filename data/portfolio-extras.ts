import content from "./portfolio-extras.json";

export type Certification = {
  id: string;
  title: string;
  issuer: string;
  issuedAt: string;
  image: string;
};

export type CodingPlatform = "hackerrank" | "leetcode" | "codechef";

export type CodingProfile = {
  platform: CodingPlatform;
  username: string;
};

export const certifications: Certification[] = content.certifications;

function parseCodingPlatform(value: string): CodingPlatform {
  if (value === "hackerrank" || value === "leetcode" || value === "codechef") return value;
  throw new Error(`Unsupported coding platform: ${value}`);
}

export const codingProfiles: CodingProfile[] = content.codingProfiles.map((profile) => ({
  ...profile,
  platform: parseCodingPlatform(profile.platform),
}));
