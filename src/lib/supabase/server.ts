import { createClient } from "@supabase/supabase-js";

let cachedSupabaseServer: ReturnType<typeof createClient<any>> | null = null;

const requireEnv = (name: string): string => {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`${name} is not set`);
  }
  return value;
};

export const getSupabaseServer = () => {
  if (cachedSupabaseServer) {
    return cachedSupabaseServer;
  }

  cachedSupabaseServer = createClient<any>(
    requireEnv("NEXT_PUBLIC_SUPABASE_URL"),
    requireEnv("SUPABASE_SERVICE_ROLE_KEY"),
    {
      auth: {
        persistSession: false,
      },
    }
  );

  return cachedSupabaseServer;
};
