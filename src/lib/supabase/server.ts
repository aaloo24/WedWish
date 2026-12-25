import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { supabasePublishableKey, supabaseUrl } from "@/lib/env";
import { cookieOptions } from "@/lib/supabase/cookie-options";

/** Supabase as the logged-in couple. The database privacy rules apply. */
export async function createClient() {
  const store = await cookies();
  return createServerClient(supabaseUrl(), supabasePublishableKey(), {
    cookieOptions,
    cookies: {
      getAll: () => store.getAll(),
      setAll(items) {
        try {
          for (const { name, value, options } of items) store.set(name, value, options);
        } catch {
          // Pages cannot set cookies. src/proxy.ts refreshes the login instead.
        }
      },
    },
  });
}
