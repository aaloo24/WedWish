import "server-only";
import { cookies } from "next/headers";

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
