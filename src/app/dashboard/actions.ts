"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { siteUrl } from "@/lib/env";
import { requireUser } from "@/lib/session";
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
