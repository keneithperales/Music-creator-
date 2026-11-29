import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { jsonError } from "./http";

const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
const publishable = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const secret = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;

const authClient: SupabaseClient | null =
  url && publishable ? createClient(url, publishable, { auth: { persistSession: false, autoRefreshToken: false } }) : null;
const adminClient: SupabaseClient | null =
  url && secret ? createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } }) : null;

/**
 * Identifies the caller from `Authorization: Bearer <access token>`.
 * Returns a Response to send back when the request must be rejected.
 */
export async function authorize(request: Request): Promise<{ userId: string | null } | Response> {
  const token = request.headers.get("authorization")?.match(/^Bearer (.+)$/)?.[1];
  let userId: string | null = null;
  if (token && authClient) {
    const { data, error } = await authClient.auth.getUser(token);
    if (error || !data.user) return jsonError("Your session expired. Sign in again.", 401);
    userId = data.user.id;
  }
  if (!userId && process.env.AI_REQUIRES_SIGN_IN === "true") {
    return jsonError("Sign in to use AI features.", 401);
  }
  return { userId };
}

/** Records usage in the credits ledger (needs SUPABASE_SECRET_KEY). Never blocks the request. */
export function logUsage(userId: string | null, kind: "lyrics" | "song" | "cover", credits = 0) {
  if (!userId || !adminClient) return;
  void adminClient
    .from("usage_events")
    .insert({ user_id: userId, kind, credits })
    .then(({ error }) => error && console.error("usage log failed", error.message));
}
