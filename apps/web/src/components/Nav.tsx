"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { accountsEnabled, useSession } from "@/lib/account";
import { useSyncStatus } from "@/lib/store";

const TABS = [
  { href: "/", label: "Start" },
  { href: "/write", label: "Write" },
  { href: "/create", label: "Create" },
  { href: "/library", label: "Library" },
  { href: "/albums", label: "Albums" },
];

const SYNC_LABEL = { off: "", syncing: "Syncing…", synced: "Synced", error: "Sync paused" } as const;

export function Nav() {
  const path = usePathname();
  const { session } = useSession();
  const sync = useSyncStatus();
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
      {accountsEnabled && (
        <Link href="/account" className={`tab account ${path === "/account" ? "active" : ""}`} title={sync.error}>
          {session ? (
            <>
              <i className={`dot ${sync.state}`} aria-hidden /> {SYNC_LABEL[sync.state] || "Account"}
            </>
          ) : (
            "Sign in"
          )}
        </Link>
      )}
    </nav>
  );
}
