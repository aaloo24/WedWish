import type { CookieOptionsWithName } from "@supabase/ssr";

/** Login cookies are read only by our server, so scripts in the page cannot touch them. */
export const cookieOptions: CookieOptionsWithName = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax",
  path: "/",
};
