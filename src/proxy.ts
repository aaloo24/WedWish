import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { supabasePublishableKey, supabaseUrl } from "@/lib/env";
import { securityPolicy } from "@/lib/security-policy";
import { cookieOptions } from "@/lib/supabase/cookie-options";

/** Keeps couples logged in, guards the dashboard, and gives every page its security policy. */
export async function proxy(request: NextRequest) {
  // Next.js reads the nonce from this header and puts it on its own scripts.
  const policy = securityPolicy(btoa(crypto.randomUUID()), supabaseUrl());
  request.headers.set("Content-Security-Policy", policy);
  let response = NextResponse.next({ request });

  const supabase = createServerClient(supabaseUrl(), supabasePublishableKey(), {
    cookieOptions,
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(items, headers) {
        for (const { name, value } of items) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of items) response.cookies.set(name, value, options);
        for (const [name, value] of Object.entries(headers ?? {})) response.headers.set(name, value);
      },
    },
  });
  const { data } = await supabase.auth.getClaims();

  if (!data?.claims && request.nextUrl.pathname.startsWith("/dashboard")) {
    const login = new URL("/login", request.url);
    login.searchParams.set("next", request.nextUrl.pathname);
    return NextResponse.redirect(login);
  }
  response.headers.set("Content-Security-Policy", policy);
  return response;
}

// The landing and privacy pages are ready-made and hold no private data, so they skip this and
// get a simpler policy in next.config.ts. Keep the two lists in step.
export const config = {
  matcher: [
    "/dashboard/:path*",
    "/login",
    "/signup",
    "/forgot-password",
    "/new-password",
    "/auth/:path*",
    "/invite/:path*",
    "/wedding/:path*",
  ],
};
