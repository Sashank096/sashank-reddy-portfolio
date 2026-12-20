import { NextResponse } from "next/server";
import { consumeRateLimit, requestAddress } from "@/lib/rate-limit";
import {
  clearStudioSession,
  createStudioAccount,
  hasStudioSession,
  isStudioRequestAllowed,
  readStudioAuth,
  setStudioSession,
  studioEnabled,
  verifyStudioPassword,
} from "@/lib/studio-auth";

function unavailable() {
  return NextResponse.json({ error: "The studio is unavailable." }, { status: 404 });
}

export async function GET(request: Request) {
  if (!studioEnabled() || !isStudioRequestAllowed(request)) return unavailable();
  return NextResponse.json(
    {
      configured: Boolean(await readStudioAuth()),
      authenticated: await hasStudioSession(),
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

export async function POST(request: Request) {
  if (!studioEnabled() || !isStudioRequestAllowed(request)) return unavailable();
  if (!consumeRateLimit(`studio-login:${requestAddress(request)}`, 10, 15 * 60 * 1000)) {
    return NextResponse.json({ error: "Too many sign-in attempts. Try again in 15 minutes." }, { status: 429 });
  }
  if (Number(request.headers.get("content-length") ?? 0) > 10_000) {
    return NextResponse.json({ error: "Sign-in request is too large." }, { status: 413 });
  }
  const body = await request.json() as { email?: unknown; password?: unknown };
  if (typeof body.email !== "string"
    || body.email.length > 254
    || typeof body.password !== "string"
    || body.password.length > 1024) {
    return NextResponse.json({ error: "Enter your email and password." }, { status: 400 });
  }

  const config = await readStudioAuth();
  if (!config) {
    try {
      const created = await createStudioAccount(body.email, body.password);
      await setStudioSession(created);
      return NextResponse.json({ authenticated: true });
    } catch (error) {
      if (typeof error === "object" && error !== null && "code" in error && error.code === "EEXIST") {
        return NextResponse.json({ error: "Studio setup is already complete. Sign in instead." }, { status: 409 });
      }
      if (error instanceof Error && (error.message.startsWith("Enter ") || error.message.startsWith("Choose "))) {
        return NextResponse.json({ error: error.message }, { status: 400 });
      }
      throw error;
    }
  }

  if (!verifyStudioPassword(config, body.email, body.password)) {
    return NextResponse.json({ error: "Email or password is incorrect." }, { status: 401 });
  }
  await setStudioSession(config);
  return NextResponse.json({ authenticated: true });
}

export async function DELETE(request: Request) {
  if (!studioEnabled() || !isStudioRequestAllowed(request)) return unavailable();
  await clearStudioSession();
  return NextResponse.json({ authenticated: false });
}
