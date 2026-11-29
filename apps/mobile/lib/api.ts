import { MusicCreatorApi } from '@music-creator/core';
import { supabase } from './supabase';

/**
 * The mobile app talks to the web app's API routes, which hold the API keys.
 * Set EXPO_PUBLIC_API_URL to the deployed web app, or to your computer's LAN
 * address (e.g. http://192.168.1.20:3000) when testing on a phone.
 */
export const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:3000';
export const api = new MusicCreatorApi(API_URL, async () => {
  const { data } = (await supabase?.auth.getSession()) ?? { data: { session: null } };
  return data.session?.access_token;
});
