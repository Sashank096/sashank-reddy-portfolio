"use client";

import Link from "next/link";
import { site } from "@/data/site";

export default function Footer() {
  return (
    <footer className="footer">
      <div className="container footer-in">
        {process.env.NODE_ENV === "development"
          ? <Link className="footer-studio-link" href="/studio">© 2026 {site.name}</Link>
          : <p>© 2026 {site.name}</p>}
        <p className="footer-links">
          <a href={site.github} target="_blank" rel="noopener noreferrer">GitHub</a>
          <a href={site.linkedin} target="_blank" rel="noopener noreferrer">LinkedIn</a>
          <a href={`mailto:${site.email}`}>Email</a>
        </p>
      </div>
    </footer>
  );
}
