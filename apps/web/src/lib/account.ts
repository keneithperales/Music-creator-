"use client";

import type { Session } from "@supabase/supabase-js";
import { useSyncExternalStore } from "react";
import { LibrarySync } from "@music-creator/core";
import { store } from "./store";
import { accountsConfigured, supabase } from "./supabase";

let session: Session | null = null;
let ready = !supabase;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

if (supabase) {
  const client = supabase;
  let connectedUser: string | null = null;
  client.auth.onAuthStateChange((_event, s) => {
    session = s;
    ready = true;
    emit();
    const userId = s?.user.id ?? null;
    if (userId === connectedUser) return;
    connectedUser = userId;
    // Supabase advises not to call its methods inside this callback; defer.
    setTimeout(() => {
      if (userId) void store.connect(new LibrarySync(client, userId));
      else void store.disconnect();
    });
  });
  // Pull changes from other devices when the tab comes back.
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && session) void store.syncNow();
  });
}

export const accountsEnabled = accountsConfigured;

export function useSession(): { session: Session | null; ready: boolean } {
  const s = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => session,
    () => null,
  );
  return { session: s, ready };
}

export async function sendCode(email: string) {
  const { error } = await supabase!.auth.signInWithOtp({ email, options: { shouldCreateUser: true } });
  if (error?.status === 429) throw new Error("A code was just sent. Wait a moment, then try again.");
  if (error) throw error;
}

export async function verifyCode(email: string, token: string) {
  const { error } = await supabase!.auth.verifyOtp({ email, token, type: "email" });
  if (error?.code === "otp_expired") throw new Error("That code is wrong or has expired. Check the latest email, or request a new code.");
  if (error) throw error;
}

/** Uploads anything pending, signs out, and clears this device's copy of the library. */
export async function signOut() {
  await store.disconnect({ clearLocal: true });
  await supabase!.auth.signOut();
}
