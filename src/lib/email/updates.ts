import "server-only";
import { after } from "next/server";
import { siteUrl } from "@/lib/env";
import { rupees, timeLeft } from "@/lib/gifts";
import { createAdminClient } from "@/lib/supabase/admin";
import { emailSettings, sendEmail } from "./send";
import type { EmailContent } from "./template";

type QueuedEmail = {
  id: number;
  kind: "expiring" | "released" | "group_ready" | "pledge_cancelled" | "thanks" | "upi_changed";
  gift_title: string;
  amount: number | null;
  note: string | null;
  upi_id: string | null;
  to_email: string;
  to_name: string;
  slug: string;
  first_name: string;
  second_name: string;
  expires_at: string | null;
};

function describe(email: QueuedEmail): EmailContent & { subject: string } {
  const { gift_title: gift, kind, note, upi_id, expires_at } = email;
  const couple = `${email.first_name} and ${email.second_name}`;
  const share = rupees(email.amount ?? 0);
  const hello = `Hello ${email.to_name},`;
  const page = `${siteUrl()}/wedding/${email.slug}`;
  const myGifts = { label: "Open My gifts", link: `${page}/my-gifts` };
  const footer = `You get this because you chose a gift on ${couple}'s wedding page. Reply to this email if you need help.`;

  switch (kind) {
    case "expiring": {
      const time = expires_at ? timeLeft(expires_at) : "a little time";
      return {
        subject: `Your reservation of ${gift} ends soon`,
        title: "Your reservation ends soon",
        paragraphs: [
          hello,
          `You have ${time} left to buy ${gift}. After that, other guests can choose it.`,
          "Already bought it? Open My gifts and press “I have bought it”.",
        ],
        button: myGifts,
        footer,
      };
    }
    case "released":
      return {
        subject: `${gift} is no longer reserved for you`,
        title: "Your reservation was ended",
        paragraphs: [
          hello,
          `${couple} ended your reservation of ${gift}. If you already bought it, please speak to them before sending it.`,
        ],
        button: { label: "See the wishlist", link: page },
        footer,
      };
    case "group_ready":
      return {
        subject: `The group for ${gift} is ready`,
        title: "You can pay your share now",
        paragraphs: [
          hello,
          `The group gift ${gift} is ready. Your share is ${share}.`,
          "Open My gifts to pay the couple by UPI. We never ask for your UPI PIN.",
        ],
        button: myGifts,
        footer,
      };
    case "pledge_cancelled":
      return {
        subject: `Please do not pay for ${gift}`,
        title: "Your pledge was cancelled",
        paragraphs: [
          hello,
          `${couple} cancelled your pledge of ${share} for ${gift}, so please do not pay it. If you already paid, please speak to them.`,
        ],
        button: { label: "See the wishlist", link: page },
        footer,
      };
    case "thanks":
      return {
        subject: `${couple} thank you`,
        title: `${couple} thank you`,
        paragraphs: [hello, note ? "They received your gift and wrote this:" : "They received your gift and are very grateful."],
        quote: note || undefined,
        footer,
      };
    case "upi_changed":
      return {
        subject: "Your UPI ID on WedWish was changed",
        title: "Your UPI ID was changed",
        paragraphs: [
          upi_id
            ? `Guests now pay to ${upi_id}.`
            : "Your UPI ID was removed, so guests cannot pay until you add one.",
          "If neither of you did this, log in now, correct it, and change your password.",
        ],
        button: { label: "Check payment details", link: `${siteUrl()}/dashboard/wedding#upi` },
        footer: "You get this because you manage a wedding on WedWish.",
      };
  }
}

/** Sends the emails that wait in the database. Safe to run at any time, and twice at once. */
export async function sendUpdates(): Promise<number> {
  // Your own computer shares the database with the real site, but must not send for it.
  if (process.env.NODE_ENV !== "production" || !emailSettings()) return 0;
  const admin = createAdminClient();
  const stopAt = Date.now() + 20_000;
  let sent = 0;
  while (Date.now() < stopAt) {
    const { data, error } = await admin.rpc("take_emails", { p_most: 5 });
    if (error) throw new Error(`Could not read the waiting emails: ${error.message}`);
    const emails = data as QueuedEmail[];
    if (emails.length === 0) break;
    for (const email of emails) {
      const from = email.kind === "upi_changed" ? undefined : `${email.first_name} and ${email.second_name} on WedWish`;
      // Stops at the first problem. The rest stay in the queue and are tried again later.
      await sendEmail({ to: email.to_email, from, share: 0.7, ...describe(email) });
      const done = await admin.rpc("email_was_sent", { p_id: email.id });
      if (done.error) throw new Error(`Could not mark an email as sent: ${done.error.message}`);
      sent++;
    }
  }
  return sent;
}

/** Sends waiting emails right after this page or action has answered, so nobody waits for them. */
export const sendUpdatesSoon = () =>
  after(async () => {
    try {
      await sendUpdates();
    } catch (error) {
      console.error("Waiting emails were not sent yet", error);
    }
  });
