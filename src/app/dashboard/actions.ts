"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { siteUrl } from "@/lib/env";
import { sendUpdatesSoon } from "@/lib/email/updates";
import { setLock } from "@/lib/page-lock";
import { PhotoError, removeAllPhotos, removePhoto, savePhoto } from "@/lib/photo-store";
import { tooManyTries } from "@/lib/rate-limit";
import { getMyWedding, requireUser, requireWedding } from "@/lib/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

const GENERAL = "Something went wrong on our side. Please try again.";

const weddingRule = z.object({
  first_name: z.string().trim().min(1, "Enter the first name.").max(40, "Keep each name under 40 letters."),
  second_name: z.string().trim().min(1, "Enter the second name.").max(40, "Keep each name under 40 letters."),
  wedding_date: z.union([z.literal(""), z.iso.date("Choose a real date, or leave it empty.")]),
  venue: z.string().trim().max(120, "Keep the venue under 120 letters."),
});

export type WeddingFormState = { error?: string; values?: Record<string, string> };

export async function createWedding(_: WeddingFormState, form: FormData): Promise<WeddingFormState> {
  await requireUser();
  const values = Object.fromEntries(
    ["first_name", "second_name", "wedding_date", "venue"].map((name) => [name, String(form.get(name) ?? "")]),
  );
  const input = weddingRule.safeParse(values);
  if (!input.success) return { error: input.error.issues[0]?.message ?? GENERAL, values };

  const supabase = await createClient();
  const { error } = await supabase.rpc("create_wedding", {
    p_first_name: input.data.first_name,
    p_second_name: input.data.second_name,
    p_wedding_date: input.data.wedding_date || null,
    p_venue: input.data.venue,
  });
  // A second click finds the wedding already made, which is fine.
  if (error && error.message !== "already_has_wedding") {
    console.error("Create wedding failed", error);
    return { error: GENERAL, values };
  }
  revalidatePath("/dashboard");
  redirect("/dashboard");
}

export type InviteState = { error?: string; link?: string };

export async function createPartnerLink(): Promise<InviteState> {
  await requireUser();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_host_invite");
  if (error?.message === "wedding_has_two_hosts") return { error: "Your partner has already joined." };
  if (error || typeof data !== "string") {
    console.error("Create invite failed", error);
    return { error: GENERAL };
  }
  return { link: `${siteUrl()}/invite/${data}` };
}

export type SaveState = { error?: string; saved?: boolean; values?: Record<string, string> };

const detailsRule = weddingRule.extend({
  welcome_message: z.string().trim().max(1000, "Keep the welcome message under 1,000 letters."),
  reservation_days: z.coerce
    .number("Enter how many days to hold a gift.")
    .int("Enter whole days.")
    .min(1, "Hold gifts for at least 1 day.")
    .max(60, "Hold gifts for up to 60 days."),
});

export async function saveWedding(_: SaveState, form: FormData): Promise<SaveState> {
  const wedding = await requireWedding("/dashboard/wedding");
  const values = Object.fromEntries(
    ["first_name", "second_name", "wedding_date", "venue", "welcome_message", "reservation_days"].map((name) => [
      name,
      // Browsers send line breaks as two characters.
      String(form.get(name) ?? "").replaceAll("\r\n", "\n"),
    ]),
  );
  const input = detailsRule.safeParse(values);
  if (!input.success) return { error: input.error.issues[0]?.message ?? GENERAL, values };

  const supabase = await createClient();
  const { error } = await supabase
    .from("weddings")
    .update({ ...input.data, wedding_date: input.data.wedding_date || null })
    .eq("id", wedding.id);
  if (error) {
    console.error("Save wedding failed", error);
    return { error: GENERAL, values };
  }
  revalidatePath("/dashboard", "layout");
  return { saved: true, values };
}

const upiRule = z
  .object({
    upi_id: z
      .string()
      .trim()
      .regex(/^([A-Za-z0-9._-]{2,100}@[A-Za-z0-9.-]{2,64})?$/, "Enter a full UPI ID, like priya@okhdfcbank."),
    upi_name: z.string().trim().max(80, "Keep the name under 80 letters."),
  })
  .refine(({ upi_id, upi_name }) => !upi_id || upi_name, "Enter the name on that account, so guests can check it.");

export async function saveUpi(_: SaveState, form: FormData): Promise<SaveState> {
  const wedding = await requireWedding("/dashboard/wedding");
  const values = { upi_id: String(form.get("upi_id") ?? ""), upi_name: String(form.get("upi_name") ?? "") };
  const input = upiRule.safeParse(values);
  if (!input.success) return { error: input.error.issues[0]?.message ?? GENERAL, values };
  const supabase = await createClient();
  const { error } = await supabase
    .from("weddings")
    .update({ upi_id: input.data.upi_id || null, upi_name: input.data.upi_name || null })
    .eq("id", wedding.id);
  if (error) {
    console.error("Save UPI failed", error);
    return { error: GENERAL, values };
  }
  sendUpdatesSoon();
  revalidatePath("/dashboard", "layout");
  return { saved: true, values };
}

export async function saveCouplePhoto(_: SaveState, form: FormData): Promise<SaveState> {
  const user = await requireUser("/dashboard/wedding");
  const wedding = await requireWedding("/dashboard/wedding");
  const remove = form.get("remove") === "yes";
  let path: string | null = null;
  try {
    if (!remove) {
      if (await tooManyTries("photo", user.id, 120)) return { error: "Too many uploads. Please wait an hour." };
      path = await savePhoto(wedding.id, form.get("photo"));
    }
    const supabase = await createClient();
    const { error } = await supabase.from("weddings").update({ photo_path: path }).eq("id", wedding.id);
    if (error) throw error;
  } catch (error) {
    await removePhoto(path);
    if (error instanceof PhotoError) return { error: error.message };
    console.error("Save photo failed", error);
    return { error: GENERAL };
  }
  await removePhoto(wedding.photo_path);
  revalidatePath("/dashboard", "layout");
  return { saved: true };
}

const PUBLISH_MESSAGES: Record<string, string> = {
  coupon_not_valid: "This coupon does not work. Check the spelling, or ask for a new one.",
  payment_needed: "This coupon covers only part of the price, and online payment is not open yet.",
  no_space: "WedWish is full at the moment. Please try again later.",
  wedding_closed: "This wedding page has been closed.",
};

export async function publishWedding(_: SaveState, form: FormData): Promise<SaveState> {
  const user = await requireUser();
  const code = String(form.get("code") ?? "").trim();
  if (!code || code.length > 40) return { error: "Enter your coupon code." };
  try {
    if (await tooManyTries("coupon", user.id)) return { error: "Too many tries. Please wait an hour, then try again." };
    const { error } = await createAdminClient().rpc("publish_with_coupon", { p_user: user.id, p_code: code });
    if (error) {
      const known = PUBLISH_MESSAGES[error.message];
      if (known) return { error: known, values: { code } };
      throw error;
    }
  } catch (error) {
    console.error("Publish failed", error);
    return { error: GENERAL, values: { code } };
  }
  revalidatePath("/dashboard", "layout");
  return { saved: true };
}

export async function savePagePassword(_: SaveState, form: FormData): Promise<SaveState> {
  const wedding = await requireWedding("/dashboard/wedding");
  const off = form.get("off") === "yes";
  const password = String(form.get("password") ?? "").trim();
  if (!off && (password.length < 6 || password.length > 60)) return { error: "Use 6 to 60 letters or numbers." };
  try {
    await setLock(wedding.id, off ? null : password);
  } catch (error) {
    console.error("Save page password failed", error);
    return { error: GENERAL };
  }
  revalidatePath("/dashboard", "layout");
  return { saved: true };
}

export async function setPageOpen(open: boolean): Promise<SaveState> {
  await requireWedding("/dashboard/wedding");
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_page_open", { p_open: open });
  if (error) {
    if (error.message === "no_space") return { error: PUBLISH_MESSAGES.no_space };
    console.error("Open or close page failed", error);
    return { error: GENERAL };
  }
  revalidatePath("/dashboard", "layout");
  return { saved: true };
}

const plain = (names: string) => names.trim().replace(/\s+/g, " ").toLowerCase();

export async function deleteWedding(_: SaveState, form: FormData): Promise<SaveState> {
  const user = await requireUser("/dashboard/wedding");
  const wedding = await requireWedding("/dashboard/wedding");
  const names = `${wedding.first_name} and ${wedding.second_name}`;
  if (plain(String(form.get("names") ?? "")) !== plain(names)) return { error: `Type "${names}" to confirm.` };
  const { error } = await createAdminClient().rpc("delete_wedding", { p_user: user.id });
  if (error) {
    console.error("Delete wedding failed", error);
    return { error: GENERAL };
  }
  await removeAllPhotos(wedding.id);
  revalidatePath("/dashboard", "layout");
  redirect("/dashboard?deleted=1");
}

/** Removes the login itself. A wedding must be deleted first, because a partner may still need it. */
export async function deleteAccount(): Promise<SaveState> {
  const user = await requireUser();
  if (await getMyWedding()) return { error: "Delete your wedding first." };
  const { error } = await createAdminClient().auth.admin.deleteUser(user.id);
  if (error) {
    console.error("Delete account failed", error);
    return { error: GENERAL };
  }
  await (await createClient()).auth.signOut({ scope: "local" });
  redirect("/");
}
