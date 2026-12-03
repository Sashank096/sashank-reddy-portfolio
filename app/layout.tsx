import type { Metadata, Viewport } from "next";
import "./globals.css";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import SmoothScroll from "@/components/SmoothScroll";
import SearchPalette from "@/components/SearchPalette";
import { site } from "@/data/site";

export const metadata: Metadata = {
  title: { default: `${site.name} | ${site.tagline}`, template: `%s | ${site.name}` },
  description: `Portfolio of ${site.name}, ${site.tagline}. ${site.support}`,
  metadataBase: new URL(site.url),
  openGraph: {
    type: "website",
    title: `${site.name} | ${site.tagline}`,
    description: `Portfolio of ${site.name}, ${site.tagline}. ${site.support}`,
    siteName: site.name,
  },
  twitter: {
    card: "summary_large_image",
    title: `${site.name} | ${site.tagline}`,
    description: `Portfolio of ${site.name}, ${site.tagline}. ${site.support}`,
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#FAF7F5",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme="light" data-scroll-behavior="smooth" suppressHydrationWarning>
      <head>
        <meta name="theme-color" content="#FAF7F5" />
      </head>
      <body>
        <a className="skip" href="#main">Skip to content</a>
        <Navbar />
        <SmoothScroll />
        <main id="main">{children}</main>
        <Footer />
        <SearchPalette />
      </body>
    </html>
  );
}
