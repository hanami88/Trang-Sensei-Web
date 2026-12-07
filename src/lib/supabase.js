import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export const USERNAME_DOMAIN = 'trangsensei.local';

export function formatLoginEmail(usernameOrEmail) {
  const cleaned = String(usernameOrEmail || '').trim().toLowerCase();
  if (!cleaned) return '';
  if (cleaned.includes('@')) return cleaned;
  return `${cleaned}@${USERNAME_DOMAIN}`;
}

export function extractUsername(usernameOrEmail) {
  const cleaned = String(usernameOrEmail || '').trim().toLowerCase();
  if (!cleaned) return '';
  if (cleaned.endsWith(`@${USERNAME_DOMAIN}`)) {
    return cleaned.slice(0, -(`@${USERNAME_DOMAIN}`.length));
  }
  return cleaned;
}

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
      },
    })
  : null;
