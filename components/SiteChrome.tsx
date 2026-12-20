"use client";

import { usePathname } from "next/navigation";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import SmoothScroll from "@/components/SmoothScroll";
import SearchPalette from "@/components/SearchPalette";

export default function SiteChrome({ children }: { children: React.ReactNode }) {
  const isStudio = usePathname()?.startsWith("/studio") ?? false;

  return (
    <>
      {!isStudio && <><Navbar /><SmoothScroll /></>}
      <main id="main">{children}</main>
      {!isStudio && <><Footer /><SearchPalette /></>}
    </>
  );
}
