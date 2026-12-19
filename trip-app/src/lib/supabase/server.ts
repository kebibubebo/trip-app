import "server-only";

import { createClient } from "@supabase/supabase-js";

// Read at runtime on the server, including when configuration is supplied after build.
function settings() {
  const url = Reflect.get(process.env, "NEXT_PUBLIC_SUPABASE_URL")?.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !key || !URL.canParse(url)) return null;
  const endpoint = new URL(url);
  if (
    !["https:", "http:"].includes(endpoint.protocol) ||
    endpoint.username ||
    endpoint.password
  )
    return null;
  return { url, key };
}

export function configured() {
  return settings() !== null;
}

export function database() {
  const config = settings();
  if (!config) throw new Error("Missing Supabase configuration");
  return createClient(config.url, config.key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}
