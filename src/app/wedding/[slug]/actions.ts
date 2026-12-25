"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { rupees, type GuestGift } from "@/lib/gifts";
import { readAmount } from "@/lib/upi";
import { EmailError } from "@/lib/email/send";
import { sendUpdatesSoon } from "@/lib/email/updates";
import { deliverLink, guestLink } from "@/lib/deliver-link";
import { forgetGuest, guestSession, rememberGuest } from "@/lib/guest-session";
import { getGuest } from "@/lib/open-page";
import { getLock, giveDoorPass, opensLock } from "@/lib/page-lock";
import { tooManyTries } from "@/lib/rate-limit";
import { createAdminClient } from "@/lib/supabase/admin";
import { findWedding, loadGifts, loadWedding } from "./load";

export type GuestState = {
  error?: string;
  values?: { name?: string; email?: string; amount?: string; showName?: boolean };
  sent?: { shownLink?: string };
};

const GENERAL = "Something went wrong on our side. Please try again.";
const TOO_MANY = "Too many tries. Please wait an hour, then try again.";
const MESSAGES: Record<string, string> = {
  wedding_not_open: "This wedding page is not taking reservations.",
  gift_not_available: "This gift is no longer on the wishlist.",
  too_many_reservations: "You are already holding 5 gifts. Confirm or cancel one in My gifts first.",
  reservation_ended: "This reservation has already ended or changed. Refresh the page to see it.",
  link_not_valid: "This link has expired or was already used. Please ask for a new one.",
  group_not_open: "This group is no longer taking pledges.",
  amount_too_high: "Another guest has just pledged too, so less is needed now. Refresh the page to see how much.",
  amount_too_low: "Please pledge at least ₹100, or whatever is left.",
  already_paid: "You have already paid for this gift, so your pledge cannot change.",
  pledge_ended: "This pledge has already changed. Refresh the page to see it.",
  too_many_claims: "The couple still has 5 of your cash gifts to confirm. Please try again after that.",
  guest_limit_reached: "This wedding page has reached its guest limit. Please tell the couple.",
};

const emailRule = z.string().trim().toLowerCase().max(254).pipe(z.email("Enter a full email address, like neha@example.com."));
const nameRule = z.string().trim().min(1, "Enter your name.").max(80, "Keep your name under 80 letters.");
const field = (form: FormData, name: string) => String(form.get(name) ?? "");

const AMOUNT = "Enter the amount in whole rupees, like 2000. The most is ₹10,00,000.";

/** Checks a pledge early, so a guest is not sent a link that cannot work. The database checks again. */
async function readPledge(gift: GuestGift | undefined, text: string, mine = 0): Promise<{ amount: number } | { error: string }> {
  if (!gift?.group) return { error: MESSAGES.gift_not_available };
  const amount = readAmount(text);
  if (!amount) return { error: AMOUNT };
  const room = gift.group.target - gift.group.pledged + mine;
  if (room <= 0) return { error: MESSAGES.group_not_open };
  if (amount > room) return { error: `Only ${rupees(room)} is still needed. Please enter that or less.` };
  if (amount < Math.min(100, room)) return { error: `Please pledge at least ${rupees(Math.min(100, room))}.` };
  return { amount };
}

export async function openDoor(slug: string, _: GuestState, form: FormData): Promise<GuestState> {
  const wedding = await findWedding(slug);
  try {
    const lock = await getLock(wedding.id);
    if (lock) {
      // Many guests may share one address, such as the wi-fi at a family home.
      if (await tooManyTries("page-password", wedding.id, 1000, 100)) return { error: TOO_MANY };
      if (!(await opensLock(lock, field(form, "password").slice(0, 200)))) {
        return { error: "That password does not match. Check the message or invitation from the couple." };
      }
      await giveDoorPass(slug, lock);
    }
  } catch (error) {
    console.error("Page password check failed", error);
    return { error: GENERAL };
  }
  redirect(`/wedding/${slug}`);
}

/** First visit: we need a name, and an email that really belongs to them. */
export async function askToReserve(slug: string, giftId: string, _: GuestState, form: FormData): Promise<GuestState> {
  const values = {
    name: field(form, "name"),
    email: field(form, "email"),
    amount: field(form, "amount"),
    showName: form.get("show_name") === "yes",
  };
  const input = z.object({ name: nameRule, email: emailRule }).safeParse(values);
  if (!input.success) return { error: input.error.issues[0]?.message ?? GENERAL, values };
  const wedding = await loadWedding(slug);

  try {
    const pledge = form.has("amount")
      ? await readPledge((await loadGifts(wedding.id, null)).find(({ id }) => id === giftId), values.amount)
      : null;
    if (pledge && "error" in pledge) return { error: pledge.error, values };
    if (await tooManyTries("guest-link", input.data.email)) return { error: TOO_MANY, values };
    const { data: token, error } = await createAdminClient().rpc("create_guest_link", {
      p_wedding: wedding.id,
      p_email: input.data.email,
      p_name: input.data.name,
      p_gift: giftId,
      ...(pledge ? { p_amount: pledge.amount, p_show_name: values.showName } : {}),
    });
    if (error) {
      if (MESSAGES[error.message]) return { error: MESSAGES[error.message], values };
      throw error;
    }
    const couple = `${wedding.first_name} and ${wedding.second_name}`;
    return {
      values: { email: input.data.email },
      sent: await deliverLink(guestLink(slug, token), {
        to: input.data.email,
        from: `${couple} on WedWish`,
        subject: `One more step for your gift to ${couple}`,
        title: `Hello ${input.data.name}, one more step`,
        text: `Press the button to confirm your email and finish choosing your gift for ${couple}. The link works once, for one day.`,
        button: "Confirm my gift",
      }),
    };
  } catch (error) {
    if (error instanceof EmailError) return { error: error.message, values };
    console.error("Guest link failed", error);
    return { error: GENERAL, values };
  }
}

/** A guest on a new phone or browser asks for a link to their gifts. */
export async function askForMyGifts(slug: string, _: GuestState, form: FormData): Promise<GuestState> {
  const values = { email: field(form, "email") };
  const email = emailRule.safeParse(values.email);
  if (!email.success) return { error: email.error.issues[0]?.message ?? GENERAL, values };
  const wedding = await loadWedding(slug);

  try {
    if (await tooManyTries("guest-link", email.data)) return { error: TOO_MANY, values };
    const { data: token, error } = await createAdminClient().rpc("create_guest_link", {
      p_wedding: wedding.id,
      p_email: email.data,
    });
    if (error) {
      if (MESSAGES[error.message]) return { error: MESSAGES[error.message], values };
      throw error;
    }
    // The same answer whether or not we know this email.
    if (!token) return { values: { email: email.data }, sent: {} };
    const couple = `${wedding.first_name} and ${wedding.second_name}`;
    return {
      values: { email: email.data },
      sent: await deliverLink(guestLink(slug, token), {
        to: email.data,
        from: `${couple} on WedWish`,
        subject: `Your gifts for ${couple}`,
        title: "Open your gifts",
        text: `Press the button to see the gifts you chose for ${couple}. The link works once, for one day.`,
        button: "Open My gifts",
      }),
    };
  } catch (error) {
    if (error instanceof EmailError) return { error: error.message, values };
    console.error("My gifts link failed", error);
    return { error: GENERAL, values };
  }
}

/** Runs only when the guest presses the button, because email scanners open links by themselves. */
export async function openGuestLink(slug: string, token: string): Promise<GuestState> {
  // A private link is proof enough, so it also works on a page with a password.
  const wedding = await findWedding(slug);
  let next = "";
  try {
    const { data, error } = await createAdminClient().rpc("use_guest_link", { p_wedding: wedding.id, p_token: token });
    if (error) {
      if (MESSAGES[error.message]) return { error: MESSAGES[error.message] };
      throw error;
    }
    const result = z.object({ outcome: z.string(), session: z.string(), gift: z.string().nullable() }).parse(data);
    await rememberGuest(slug, result.session);
    next =
      result.outcome === "cash"
        ? `gift/${result.gift}`
        : `my-gifts${result.outcome === "opened" ? "" : `?result=${encodeURIComponent(result.outcome)}`}`;
  } catch (error) {
    console.error("Guest link could not be opened", error);
    return { error: GENERAL };
  }
  sendUpdatesSoon(); // this pledge may have completed a group
  revalidatePath(`/wedding/${slug}`, "layout");
  redirect(`/wedding/${slug}/${next}`);
}

/** A guest we already know reserves another gift with one press. */
export async function reserveNow(slug: string, giftId: string): Promise<GuestState> {
  const wedding = await loadWedding(slug);
  const { data, error } = await createAdminClient().rpc("reserve_as_guest", {
    p_wedding: wedding.id,
    p_session: (await guestSession()) ?? "",
    p_gift: giftId,
  });
  if (error?.message === "not_signed_in") redirect(`/wedding/${slug}/my-gifts`);
  if (error) {
    if (!MESSAGES[error.message]) console.error("Reserve failed", error);
    return { error: MESSAGES[error.message] ?? GENERAL };
  }
  revalidatePath(`/wedding/${slug}`, "layout");
  redirect(`/wedding/${slug}/my-gifts?result=${data === "taken" ? "taken" : "reserved"}`);
}

export async function changeMyReservation(slug: string, id: string, _: GuestState, form: FormData): Promise<GuestState> {
  const action = field(form, "action") === "purchased" ? "purchased" : "cancelled";
  const wedding = await loadWedding(slug);
  const { error } = await createAdminClient().rpc("change_own_reservation", {
    p_wedding: wedding.id,
    p_session: (await guestSession()) ?? "",
    p_reservation: id,
    p_action: action,
  });
  if (error && error.message !== "not_signed_in") {
    if (!MESSAGES[error.message]) console.error("Change reservation failed", error);
    return { error: MESSAGES[error.message] ?? GENERAL };
  }
  revalidatePath(`/wedding/${slug}`, "layout");
  redirect(`/wedding/${slug}/my-gifts?result=${action}`);
}

/** Runs one database function for a guest we already know, then shows My gifts with the result. */
async function guestStep(
  slug: string,
  name: "pledge_as_guest" | "change_own_pledge" | "record_cash_gift",
  details: Record<string, unknown>,
  result: string,
  values?: GuestState["values"],
): Promise<GuestState> {
  const wedding = await loadWedding(slug);
  const guest = await getGuest(slug);
  if (!guest) redirect(`/wedding/${slug}/my-gifts`);
  try {
    // Each step notifies the couple, so nobody may repeat it without end.
    if (await tooManyTries("guest-money", guest.id, 30)) return { error: TOO_MANY, values };
    const { error } = await createAdminClient().rpc(name, {
      p_wedding: wedding.id,
      p_session: (await guestSession()) ?? "",
      ...details,
    });
    if (error) {
      if (MESSAGES[error.message]) return { error: MESSAGES[error.message], values };
      throw error;
    }
  } catch (error) {
    console.error(`${name} failed`, error);
    return { error: GENERAL, values };
  }
  sendUpdatesSoon();
  revalidatePath(`/wedding/${slug}`, "layout");
  redirect(`/wedding/${slug}/my-gifts?result=${result}`);
}

/** A guest we already know joins a group, or changes their pledge. */
export async function pledgeNow(slug: string, giftId: string, mine: number, _: GuestState, form: FormData): Promise<GuestState> {
  const values = { amount: field(form, "amount"), showName: form.get("show_name") === "yes" };
  const wedding = await loadWedding(slug);
  const gift = (await loadGifts(wedding.id, null)).find(({ id }) => id === giftId);
  const pledge = await readPledge(gift, values.amount, mine);
  if ("error" in pledge) return { error: pledge.error, values };
  return guestStep(
    slug,
    "pledge_as_guest",
    { p_gift: giftId, p_amount: pledge.amount, p_show_name: values.showName },
    "pledged",
    values,
  );
}

export async function withdrawPledge(slug: string, giftId: string): Promise<GuestState> {
  return guestStep(slug, "change_own_pledge", { p_gift: giftId, p_action: "withdraw" }, "withdrawn");
}

export async function sayPledgePaid(slug: string, giftId: string): Promise<GuestState> {
  return guestStep(slug, "change_own_pledge", { p_gift: giftId, p_action: "claimed" }, "claimed");
}

export async function sayCashPaid(slug: string, giftId: string, amount: number, _: GuestState, form: FormData): Promise<GuestState> {
  const note = field(form, "note").replaceAll("\r\n", "\n").trim();
  if (note.length > 500) return { error: "Keep your message under 500 letters." };
  if (readAmount(String(amount)) !== amount) return { error: AMOUNT };
  return guestStep(slug, "record_cash_gift", { p_gift: giftId, p_amount: amount, p_note: note }, "claimed");
}

export async function leave(slug: string) {
  await forgetGuest(slug);
  redirect(`/wedding/${slug}`);
}
