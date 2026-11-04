import { supabaseAdmin } from "./supabaseAdmin";

// Admin sign in. Uses the ADMIN client only - this can never replace or
// touch whatever session the customer client (./supabase.ts) is holding
// in this browser, because the two clients persist to different storage
// keys.
export async function adminSignIn(email: string, password: string) {
  return await supabaseAdmin.auth.signInWithPassword({
    email,
    password,
  });
}

// Admin sign out. Only clears the admin session/storage key.
export async function adminSignOut() {
  return await supabaseAdmin.auth.signOut();
}

// Current admin auth user (or null).
export async function getCurrentAdminUser() {
  const {
    data: { user },
  } = await supabaseAdmin.auth.getUser();
  return user;
}

// Authoritative admin check. Calls the database's public.is_admin()
// function rather than inferring admin status from a session existing or
// from any client-readable field - the client can't be trusted to assert
// its own privilege level. Always evaluated against the ADMIN client's
// session.
export async function isAdmin(): Promise<boolean> {
  const { data, error } = await supabaseAdmin.rpc("is_admin");
  if (error) {
    console.error("is_admin() check failed:", error);
    return false;
  }
  return data === true;
}
