"use client";

import { MusicCreatorApi } from "@music-creator/core";
import { supabase } from "./supabase";

/** Same-origin client for the app's API routes; sends the user's token when signed in. */
export const api = new MusicCreatorApi("", async () => {
  const { data } = (await supabase?.auth.getSession()) ?? { data: { session: null } };
  return data.session?.access_token;
});
