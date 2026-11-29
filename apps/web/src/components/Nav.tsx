"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/", label: "Start" },
  { href: "/write", label: "Write" },
  { href: "/create", label: "Create" },
  { href: "/library", label: "Library" },
  { href: "/albums", label: "Albums" },
];

export function Nav() {
  const path = usePathname();
  return (
    <nav className="nav">
      <Link href="/" className="brand">
        <span>Music Creator</span>
      </Link>
      {TABS.map((t) => (
        <Link key={t.href} href={t.href} className={`tab ${path === t.href ? "active" : ""}`}>
          {t.label}
        </Link>
      ))}
    </nav>
  );
}
