import "server-only";
import { siteUrl } from "@/lib/env";

export type LinkKind = "signup" | "recovery";

/** The link that proves a guest's email and finishes their reservation. */
export const guestLink = (slug: string, token: string) => `${siteUrl()}/wedding/${slug}/confirm?token=${token}`;

/**
 * Hands a private link to the person who asked for it.
 *
 * Email is not connected yet. While the app runs on your own computer
 * (npm run dev), the link is returned so the page can show it. A published
 * site must never do that: anyone could then confirm someone else's email.
 */
export async function deliverLink(link: string): Promise<{ shownLink?: string }> {
  if (process.env.NODE_ENV === "production") {
    throw new Error("Email sending is not connected yet, so links cannot be delivered.");
  }
  return { shownLink: link };
}

export function confirmLink(tokenHash: string, type: LinkKind, next: string) {
  const url = new URL("/auth/confirm", siteUrl());
  url.searchParams.set("token_hash", tokenHash);
  url.searchParams.set("type", type);
  url.searchParams.set("next", next);
  return url.toString();
}
