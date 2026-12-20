import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Studio from "@/components/Studio";
import { studioEnabled } from "@/lib/studio-auth";

export const metadata: Metadata = {
  title: "Private Studio",
  robots: { index: false, follow: false, noarchive: true },
};

export default function StudioPage() {
  if (!studioEnabled()) notFound();
  return <Studio />;
}
