import { createClient, type SupabaseClient } from '@supabase/supabase-js';

let cachedClient: SupabaseClient | null = null;

function sanitizeUrl(raw: string | undefined): string {
  const cleaned = (raw ?? '').trim().replace(/^['"]+|['"]+$/g, '').trim();
  if (!cleaned) return '';
  try {
    const u = new URL(cleaned);
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.toString().replace(/\/+$/, '') : '';
  } catch {
    return '';
  }
}

/**
 * Browser Supabase client used strictly for Realtime subscriptions
 * (tramds_dispatches & tramds_dispatch_bids) — NEVER holds service role keys.
 */
export function getSupabaseBrowserClient(): SupabaseClient | null {
  if (typeof window === 'undefined') return null;
  if (cachedClient) return cachedClient;

  const url = sanitizeUrl(process.env.NEXT_PUBLIC_SUPABASE_URL);
  const anonKey = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? '').trim();
  if (!url || !anonKey) return null;

  cachedClient = createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    realtime: { params: { eventsPerSecond: 10 } },
  });
  return cachedClient;
}
