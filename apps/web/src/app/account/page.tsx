"use client";

import { useState } from "react";
import { accountsEnabled, sendCode, signOut, useSession, verifyCode } from "@/lib/account";
import { store, useLibrary, useSyncStatus } from "@/lib/store";

export default function AccountPage() {
  const { session, ready } = useSession();
  const sync = useSyncStatus();
  const lib = useLibrary();
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"email" | "code">("email");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  }

  if (!accountsEnabled) {
    return (
      <main>
        <h1>Account</h1>
        <div className="panel">Accounts aren&apos;t set up on this server yet. Everything is saved on this device.</div>
      </main>
    );
  }
  if (!ready) return null;

  if (session) {
    const count = lib.songs.length + lib.drafts.length + lib.albums.length;
    return (
      <main>
        <h1>Account</h1>
        <p className="sub">Signed in as {session.user.email}. Your library syncs to every device you sign in on.</p>
        <section className="panel">
          <div className="step">Sync</div>
          <p style={{ margin: "0 0 8px" }}>
            <i className={`dot ${sync.state}`} aria-hidden /> {sync.state === "synced" ? "Up to date" : sync.state === "syncing" ? "Syncing…" : sync.state === "error" ? "Sync paused, retrying" : "Not syncing"}
          </p>
          {sync.error && <div className="error">{sync.error}</div>}
          <p className="muted">
            {lib.drafts.length} drafts · {lib.songs.length} songs · {lib.albums.length} albums
            {sync.lastSyncedAt && ` · last synced ${new Date(sync.lastSyncedAt).toLocaleTimeString()}`}
          </p>
          <div className="row" style={{ marginTop: 12 }}>
            <button className="btn ghost" onClick={() => run(() => store.syncNow())} disabled={busy}>Sync now</button>
            <button className="btn ghost" onClick={() => run(signOut)} disabled={busy}>Sign out</button>
          </div>
          <div className="tip">Signing out removes the library from this device ({count} {count === 1 ? "item" : "items"}). It stays in your account.</div>
        </section>
      </main>
    );
  }

  return (
    <main>
      <h1>Sign in</h1>
      <p className="sub">Save your songs to an account and pick up on any device. No password needed.</p>
      <section className="panel" style={{ maxWidth: 440 }}>
        {step === "email" ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void run(async () => {
                await sendCode(email.trim());
                setStep("code");
              });
            }}
          >
            <label htmlFor="email">Email</label>
            <input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
            <div className="row" style={{ marginTop: 12 }}>
              <button className="btn" disabled={busy}>{busy ? "Sending…" : "Email me a code"}</button>
            </div>
          </form>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void run(() => verifyCode(email.trim(), code.trim()));
            }}
          >
            <label htmlFor="code">Enter the 6-digit code sent to {email}</label>
            <input
              id="code"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              required
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
              placeholder="123456"
              style={{ letterSpacing: 6, fontSize: 22 }}
            />
            <div className="row" style={{ marginTop: 12 }}>
              <button className="btn" disabled={busy || code.length < 6}>{busy ? "Checking…" : "Sign in"}</button>
              <button type="button" className="btn ghost" onClick={() => { setStep("email"); setCode(""); }}>Use another email</button>
            </div>
          </form>
        )}
        {error && <div className="error">{error}</div>}
        {lib.songs.length + lib.drafts.length + lib.albums.length > 0 && (
          <div className="tip">What you&apos;ve made on this device will be added to your account.</div>
        )}
      </section>
    </main>
  );
}
