import type { SupabaseClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;
/** Accounts are optional. Without these settings the analyzer still works and the account pages say so. */
export const configured = !!url && !!key;

let made: Promise<SupabaseClient> | null = null;
export function db(): Promise<SupabaseClient> {
  if (!url || !key) return Promise.reject(new Error('Accounts are not set up on this site yet.'));
  made ??= import('@supabase/supabase-js').then(({ createClient }) => createClient(url, key, { auth: { flowType: 'pkce' } }));
  return made;
}

/** Whether Google sign-in has been turned on for the project. */
export async function googleReady(): Promise<boolean> {
  if (!url || !key) return false;
  try {
    const r = await fetch(`${url}/auth/v1/settings`, { headers: { apikey: key } });
    return r.ok && !!((await r.json()) as { external?: { google?: boolean } }).external?.google;
  } catch { return false; }
}

/** Unwrap a Supabase answer, turning failures into a message a player can read. */
export function ok<T>(r: { data: T; error: { message: string; code?: string } | null }): T {
  if (r.error) {
    // P0001 is a message we wrote ourselves in the database functions.
    throw new Error(r.error.code === 'P0001' ? r.error.message : /fetch|network/i.test(r.error.message)
      ? 'We could not reach your account. Check your connection and try again.' : 'That did not work. Please try again.');
  }
  return r.data;
}
