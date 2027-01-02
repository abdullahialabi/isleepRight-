import { createBrowserClient } from '@supabase/ssr';

let supabase;

export function getSupabaseClient() {
  const url = import.meta.env.VITE_SUPABASE_URL;
  const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

  if (!url || !publishableKey) return null;

  if (!supabase) {
    const hostname = window.location.hostname;
    const isProductionDomain = hostname === 'isleepright.com' || hostname.endsWith('.isleepright.com');

    // Keep one Supabase session across the public site, guest app and host
    // workspace. The cookie is scoped to the parent domain, not a single
    // subdomain, so navigation never looks like an accidental sign-out.
    const cookieOptions = {
      path: '/',
      sameSite: 'lax',
      secure: window.location.protocol === 'https:',
      ...(isProductionDomain ? { domain: '.isleepright.com' } : {}),
    };

    supabase = createBrowserClient(url, publishableKey, {
      cookieOptions,
      isSingleton: true,
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });
  }

  return supabase;
}
