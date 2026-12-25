import "server-only";
import { cache } from "react";
import { guestSession } from "@/lib/guest-session";
import { createAdminClient } from "@/lib/supabase/admin";

type OpenPage = {
  wedding: {
    id: string;
    slug: string;
    first_name: string;
    second_name: string;
    wedding_date: string | null;
    venue: string;
    welcome_message: string;
    photo_path: string | null;
    reservation_days: number;
    status: "draft" | "active" | "closed";
  };
  lock: string | null;
  guest: { id: string; name: string; email: string } | null;
};

/**
 * The wedding, its page password and the guest using this browser, in one database request.
 * This uses the secret key: decide what the visitor may see before showing any of it.
 */
export const openPage = cache(async (slug: string): Promise<OpenPage | null> => {
  const { data, error } = await createAdminClient().rpc("open_page", { p_slug: slug, p_session: await guestSession() });
  if (error) throw new Error(`Could not load the wedding page: ${error.message}`);
  return data as OpenPage | null;
});

/** The guest using this browser, or null. */
export const getGuest = async (slug: string) => (await openPage(slug))?.guest ?? null;
