import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { NextResponse } from "next/server";
import { hasStudioSession, isStudioRequestAllowed, studioEnabled } from "@/lib/studio-auth";
import { commitStudioFiles, StudioGitHubError } from "@/lib/studio-github";

const IMAGE_LIMIT = process.env.NODE_ENV === "production" ? 4 * 1024 * 1024 : 8 * 1024 * 1024;
const IMAGE_LIMIT_MB = IMAGE_LIMIT / (1024 * 1024);
const IMAGE_TYPES = [
  { mime: "image/jpeg", extension: "jpg", signature: (bytes: Buffer) => bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff },
  { mime: "image/png", extension: "png", signature: (bytes: Buffer) => bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) },
  { mime: "image/webp", extension: "webp", signature: (bytes: Buffer) => bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP" },
];

export async function POST(request: Request) {
  if (!studioEnabled() || !isStudioRequestAllowed(request)) {
    return NextResponse.json({ error: "The studio is unavailable." }, { status: 404 });
  }
  if (!await hasStudioSession()) return NextResponse.json({ error: "Sign in to continue." }, { status: 401 });
  const length = Number(request.headers.get("content-length") ?? 0);
  if (length > IMAGE_LIMIT + 32_000) return NextResponse.json({ error: `Choose an image smaller than ${IMAGE_LIMIT_MB} MB.` }, { status: 413 });

  const form = await request.formData();
  const image = form.get("image");
  const kind = form.get("kind");
  if (!(image instanceof File) || !["profile", "project", "postcard", "certificate"].includes(String(kind))) {
    return NextResponse.json({ error: "Choose a profile, project, postcard, or certificate image." }, { status: 400 });
  }
  if (image.size === 0 || image.size > IMAGE_LIMIT) {
    return NextResponse.json({ error: `Choose an image smaller than ${IMAGE_LIMIT_MB} MB.` }, { status: 400 });
  }

  const bytes = Buffer.from(await image.arrayBuffer());
  const imageType = IMAGE_TYPES.find((type) => type.signature(bytes));
  if (!imageType) {
    return NextResponse.json({ error: "Use a JPEG, PNG, or WebP image." }, { status: 415 });
  }

  const folder = kind === "profile" ? "" : `${kind}s/`;
  const filename = `${randomUUID()}.${imageType.extension}`;
  if (process.env.NODE_ENV !== "development") {
    try {
      const commit = await commitStudioFiles(
        [{ path: `public/images/${folder}${filename}`, base64: bytes.toString("base64") }],
        "Upload portfolio image from Studio",
      );
      return NextResponse.json({
        src: `/images/${folder}${filename}`,
        committed: true,
        commitUrl: commit.url,
      });
    } catch (error) {
      if (error instanceof StudioGitHubError) {
        return NextResponse.json({ error: error.message }, { status: 502 });
      }
      throw error;
    }
  }

  const directory = join(process.cwd(), "public", "images", folder);
  await mkdir(directory, { recursive: true });
  await writeFile(join(directory, filename), bytes, { flag: "wx" });
  return NextResponse.json({ src: `/images/${folder}${filename}` });
}
