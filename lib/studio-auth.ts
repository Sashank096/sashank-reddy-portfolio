import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { cookies } from "next/headers";

const AUTH_FILE = join(process.cwd(), ".studio-auth.json");
const COOKIE_NAME = "portfolio_studio";
const SESSION_TTL_SECONDS = 60 * 60 * 8;

type StudioAuth = {
  email: string;
  salt: string;
  passwordHash: string;
  sessionSecret: string;
};

function isMissingFile(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === "ENOENT";
}

export async function readStudioAuth(): Promise<StudioAuth | null> {
  try {
    return JSON.parse(await readFile(AUTH_FILE, "utf8")) as StudioAuth;
  } catch (error) {
    if (isMissingFile(error)) return null;
    throw error;
  }
}

export function studioEnabled(): boolean {
  return process.env.NODE_ENV === "development";
}

export function isLocalStudioRequest(request: Request): boolean {
  const host = request.headers.get("host")?.toLowerCase().replace(/:\d+$/, "");
  return host === "localhost" || host === "127.0.0.1" || host === "[::1]" || host === "::1";
}

export async function hasStudioSession(): Promise<boolean> {
  if (!studioEnabled()) return false;
  const config = await readStudioAuth();
  if (!config) return false;

  const token = (await cookies()).get(COOKIE_NAME)?.value;
  if (!token) return false;

  const [expires, signature] = token.split(".");
  if (!expires || !signature || !/^\d+$/.test(expires) || Number(expires) <= Date.now()) return false;

  const expected = createHmac("sha256", config.sessionSecret).update(expires).digest();
  let actual: Buffer;
  try {
    actual = Buffer.from(signature, "base64url");
  } catch {
    return false;
  }
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export function verifyStudioPassword(config: StudioAuth, email: string, password: string): boolean {
  if (email.trim().toLowerCase() !== config.email) return false;
  const actual = scryptSync(password, config.salt, 64);
  const expected = Buffer.from(config.passwordHash, "hex");
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export async function createStudioAccount(email: string, password: string): Promise<StudioAuth> {
  const normalizedEmail = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    throw new Error("Enter a valid email address.");
  }
  if (password.length < 12) {
    throw new Error("Choose a password with at least 12 characters.");
  }

  const salt = randomBytes(16).toString("hex");
  const config: StudioAuth = {
    email: normalizedEmail,
    salt,
    passwordHash: scryptSync(password, salt, 64).toString("hex"),
    sessionSecret: randomBytes(32).toString("hex"),
  };
  await writeFile(AUTH_FILE, JSON.stringify(config, null, 2), { encoding: "utf8", flag: "wx" });
  return config;
}

export async function setStudioSession(config: StudioAuth): Promise<void> {
  const expires = String(Date.now() + SESSION_TTL_SECONDS * 1000);
  const signature = createHmac("sha256", config.sessionSecret).update(expires).digest("base64url");
  (await cookies()).set(COOKIE_NAME, `${expires}.${signature}`, {
    httpOnly: true,
    sameSite: "strict",
    secure: false,
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}

export async function clearStudioSession(): Promise<void> {
  (await cookies()).delete(COOKIE_NAME);
}
