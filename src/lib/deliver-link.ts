import "server-only";
import { sendEmail } from "@/lib/email/send";
import { siteUrl } from "@/lib/env";

export type LinkKind = "signup" | "recovery";

/** The link that proves a guest's email and finishes their gift. */
export const guestLink = (slug: string, token: string) => `${siteUrl()}/wedding/${slug}/confirm?token=${token}`;

type LinkEmail = { to: string; subject: string; title: string; text: string; button: string; from?: string };

/**
 * Sends a private link to the person who asked for it.
 *
 * On your own computer (npm run dev), the link is returned so the page can show it.
 * A published site must never do that: anyone could then confirm someone else's email.
 */
export async function deliverLink(link: string, email: LinkEmail): Promise<{ shownLink?: string }> {
  if (process.env.NODE_ENV !== "production") return { shownLink: link };
  const { text, button, ...rest } = email;
  await sendEmail({
    ...rest,
    paragraphs: [text],
    button: { label: button, link },
    footer: "If you did not ask for this, you can ignore it. Nothing happens until the link is used. Please do not forward it.",
  });
  return {};
}

export function confirmLink(tokenHash: string, type: LinkKind, next: string) {
  const url = new URL("/auth/confirm", siteUrl());
  url.searchParams.set("token_hash", tokenHash);
  url.searchParams.set("type", type);
  url.searchParams.set("next", next);
  return url.toString();
}
