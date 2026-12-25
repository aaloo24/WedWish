"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { CATEGORIES, PRIORITIES, type Priority } from "@/lib/gifts";
import { PhotoError, removePhoto, savePhoto } from "@/lib/photo-store";
import { tooManyTries } from "@/lib/rate-limit";
import { requireUser, requireWedding } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";

export type GiftFormState = { error?: string; values?: Record<string, string> };

const GENERAL = "Something went wrong on our side. Please try again.";
const FIELDS = ["title", "price", "kind", "category", "priority", "product_url", "description"];

const linkRule = z
  .string()
  .trim()
  .max(2000, "This link is too long.")
  .transform((value, context) => {
    if (!value) return null;
    try {
      const url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(value) ? value : `https://${value}`);
      if (url.protocol === "http:") url.protocol = "https:";
      if (url.protocol === "https:" && url.hostname.includes(".") && !url.username) return url.toString();
    } catch {
      // Falls through to the message below.
    }
    context.addIssue({ code: "custom", message: "Enter a full shop link, like https://www.amazon.in/..." });
    return z.NEVER;
  });

const giftRule = z.object({
  title: z.string().trim().min(1, "Enter the name of the gift.").max(120, "Keep the name under 120 letters."),
  price: z
    .string()
    .transform((value) => value.replace(/[₹,\s]/g, ""))
    .pipe(z.string().regex(/^\d{1,8}$/, "Enter the price in whole rupees, like 2500."))
    .transform(Number)
    .pipe(z.number().min(1, "Enter a price above zero.").max(10_000_000, "Enter a price up to ₹1,00,00,000.")),
  category: z.enum(CATEGORIES, "Choose a category."),
  priority: z.enum(Object.keys(PRIORITIES) as [Priority, ...Priority[]], "Choose how much you want it."),
  product_url: linkRule,
  description: z.string().trim().max(1000, "Keep the note under 1,000 letters."),
});

/** A cash gift has no price, shop or category. */
const cashRule = giftRule.pick({ title: true, description: true });

const MESSAGES: Record<string, string> = {
  gift_limit_reached: "You have reached 200 gifts. Remove one to add another.",
  group_has_pledges: "Guests have already pledged towards this gift, so its price cannot change.",
  gift_in_use: "A guest has already responded to this gift, so it cannot be removed.",
  gift_not_found: "This gift was already removed.",
};

export async function saveGift(giftId: string | null, _: GiftFormState, form: FormData): Promise<GiftFormState> {
  const user = await requireUser("/dashboard/gifts");
  const wedding = await requireWedding("/dashboard/gifts");
  const values = Object.fromEntries(
    FIELDS.map((name) => [name, String(form.get(name) ?? "").replaceAll("\r\n", "\n")]),
  );
  const supabase = await createClient();
  const hasImage = form.get("image") instanceof File;
  let newImage: string | null = null;
  let oldImage: string | null = null;
  try {
    let kind = ["group", "cash"].includes(values.kind) ? values.kind : "single";
    if (giftId) {
      // The privacy rules return nothing when the gift belongs to someone else.
      const { data, error } = await supabase
        .from("gifts")
        .select("image_path,kind")
        .eq("id", giftId)
        .maybeSingle<{ image_path: string | null; kind: string }>();
      if (error) throw error;
      if (!data) return { error: MESSAGES.gift_not_found, values };
      oldImage = data.image_path;
      kind = data.kind; // how a gift is given never changes later
    }
    const input = (kind === "cash" ? cashRule : giftRule).safeParse(values);
    if (!input.success) return { error: input.error.issues[0]?.message ?? GENERAL, values };
    if (hasImage) {
      if (await tooManyTries("photo", user.id, 120)) return { error: "Too many uploads. Please wait an hour.", values };
      newImage = await savePhoto(wedding.id, form.get("image"));
    }

    const details = { ...input.data, ...(newImage ? { image_path: newImage } : {}) };
    const { error } = giftId
      ? await supabase.from("gifts").update(details).eq("id", giftId)
      : await supabase
          .from("gifts")
          .insert({ ...details, wedding_id: wedding.id, kind });
    if (error) {
      const known = MESSAGES[error.message];
      if (!known) throw error;
      await removePhoto(newImage);
      return { error: known, values };
    }
  } catch (error) {
    await removePhoto(newImage);
    if (error instanceof PhotoError) return { error: error.message, values };
    console.error("Save gift failed", error);
    return { error: GENERAL, values };
  }
  if (newImage) await removePhoto(oldImage);
  revalidatePath("/dashboard", "layout");
  redirect("/dashboard/gifts");
}

export async function deleteGift(giftId: string): Promise<GiftFormState> {
  await requireUser("/dashboard/gifts");
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("delete_gift", { p_gift: giftId });
  if (error) {
    const known = MESSAGES[error.message];
    if (!known) console.error("Delete gift failed", error);
    return { error: known ?? GENERAL };
  }
  await removePhoto(typeof data === "string" ? data : null);
  revalidatePath("/dashboard", "layout");
  redirect("/dashboard/gifts");
}
