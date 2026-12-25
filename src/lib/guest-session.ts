import "server-only";
import { cookies } from "next/headers";
import { cache } from "react";
import { createAdminClient } from "@/lib/supabase/admin";

const COOKIE = "wedwish-guest";
const NINETY_DAYS = 60 * 60 * 24 * 90;

/** Remembers a guest on this device, for this wedding page only. */
export async function rememberGuest(slug: string, session: string) {
  (await cookies()).set(COOKIE, session, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: `/wedding/${slug}`,
    maxAge: NINETY_DAYS,
  });
}

export async function forgetGuest(slug: string) {
  (await cookies()).set(COOKIE, "", { path: `/wedding/${slug}`, maxAge: 0 });
}

export async function guestSession(): Promise<string | null> {
  const value = (await cookies()).get(COOKIE)?.value;
  return value && /^[0-9a-f]{64}$/.test(value) ? value : null;
}

/** The guest using this browser, or null. */
export const getGuest = cache(async (weddingId: string) => {
  const session = await guestSession();
  if (!session) return null;
  const admin = createAdminClient();
  const { data: id, error } = await admin.rpc("find_guest", { p_wedding: weddingId, p_session: session });
  if (error) throw new Error(`Could not check the guest: ${error.message}`);
  if (typeof id !== "string") return null;
  const guest = await admin.from("guests").select("id,name,email").eq("id", id).maybeSingle<{
    id: string;
    name: string;
    email: string;
  }>();
  if (guest.error) throw new Error(`Could not load the guest: ${guest.error.message}`);
  return guest.data;
});
