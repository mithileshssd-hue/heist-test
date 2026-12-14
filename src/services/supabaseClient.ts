import { createClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabasePublishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

if (!supabaseUrl || !supabasePublishableKey) {
  throw new Error("Supabase frontend configuration is missing.");
}

export const supabase = createClient(supabaseUrl, supabasePublishableKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
});

let anonymousSignIn: ReturnType<typeof startAnonymousSession> | undefined;

export async function ensureSupabaseSession() {
  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (session) return session;

  anonymousSignIn ??= startAnonymousSession().finally(() => {
    anonymousSignIn = undefined;
  });
  return anonymousSignIn;
}

async function startAnonymousSession() {

  const { data, error } = await supabase.auth.signInAnonymously();
  if (error) throw error;
  if (!data.session) throw new Error("Supabase authentication did not create a session.");
  return data.session;
}
