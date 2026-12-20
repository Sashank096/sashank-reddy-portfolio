"use client";

import { useState } from "react";
import Link from "next/link";
import { site } from "@/data/site";
import { CloseIcon, MenuIcon, SearchIcon } from "./ui/Icons";

const links = [
  { href: "/#projects", label: "Projects" },
  { href: "/#coding", label: "Coding" },
  { href: "/#about", label: "About" },
  { href: "/#certificates", label: "Certificates" },
  { href: "/#skills", label: "Skills" },
  { href: "/#postcards", label: "Postcards" },
  { href: "/#contact", label: "Contact" },
];

export default function Navbar() {
  const [menu, setMenu] = useState(false);

  return (
    <header className="nav">
      <div className="container nav-in">
        <Link href="/" className="brand" onClick={() => setMenu(false)}>
          <span className="brand-mark" aria-hidden="true">S<span>.</span></span>
          <span className="display">{site.name}</span>
        </Link>

        <nav className="navlinks" aria-label="Main">
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              onClick={() => setMenu(false)}
            >
              {l.label}
            </Link>
          ))}
        </nav>

        <div className="nav-actions">
          <button
            className="searchbtn"
            onClick={() => window.dispatchEvent(new Event("open-search"))}
            aria-label="Search the portfolio"
          >
            <SearchIcon />
            <span className="searchbtn-text">Search</span>
          </button>
          <button
            className="iconbtn menu-btn"
            onClick={() => setMenu((m) => !m)}
            aria-label={menu ? "Close menu" : "Open menu"}
            aria-expanded={menu}
          >
            {menu ? <CloseIcon /> : <MenuIcon />}
          </button>
        </div>
      </div>

      {menu && (
        <nav className="mobile-menu container" aria-label="Mobile">
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              onClick={() => setMenu(false)}
            >
              {l.label}
            </Link>
          ))}
        </nav>
      )}
    </header>
  );
}
