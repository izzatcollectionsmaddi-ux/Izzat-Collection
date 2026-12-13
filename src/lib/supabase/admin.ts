import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { getSupabasePublicEnv, getSupabaseServiceRoleKey } from "../env";

let cachedAdminClient: SupabaseClient | null = null;

export function createAdminSupabaseClient(): SupabaseClient {
  if (cachedAdminClient) {
    return cachedAdminClient;
  }
  const { url } = getSupabasePublicEnv();
  const serviceKey = getSupabaseServiceRoleKey();
  cachedAdminClient = createClient(url, serviceKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
  return cachedAdminClient;
}
