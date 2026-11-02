import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error("Missing Supabase environment variables");
}

/**
 * ADMIN-only Supabase client.
 *
 * Same Supabase project/anon key as the customer client (./supabase.ts) -
 * RLS via auth.uid() / is_admin() works identically either way - but this
 * client persists its session under its OWN storage key ('sb-admin-auth').
 *
 * Because the two clients use different storage keys, they hold two
 * completely independent GoTrue sessions in the same browser:
 *   - Signing in/out here never touches the customer session.
 *   - Signing in/out on the customer client never touches this session.
 *
 * This client intentionally never calls signInAnonymously() - there is no
 * such thing as a "guest admin". Only import this from code under
 * src/admin/** (or admin-only lib helpers). Customer-facing pages must keep
 * using ./supabase.ts.
 */
export const supabaseAdmin = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
    storageKey: 'sb-admin-auth',
  },
});
