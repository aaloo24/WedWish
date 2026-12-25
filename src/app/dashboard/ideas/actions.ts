"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { answersRule } from "@/lib/gift-ideas";
import { requireWedding } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";

export type IdeaState = { error?: string; giftId?: string };

const GENERAL = "Something went wrong on our side. Please try again.";
const MESSAGES: Record<string, string> = {
  already_added: "This is already on your wishlist.",
  gift_limit_reached: "You have reached 200 gifts. Remove one to add another.",
  idea_not_found: "This idea is no longer available.",
};

export async function saveQuiz(_: IdeaState, form: FormData): Promise<IdeaState> {
  const wedding = await requireWedding("/dashboard/ideas");
  let sent: unknown;
  try {
    sent = JSON.parse(String(form.get("answers")));
  } catch {
    return { error: GENERAL };
  }
  const input = answersRule.safeParse(sent);
  if (!input.success) return { error: GENERAL };
  // What they own only removes ideas, so it is not enough on its own.
  if (Object.entries(input.data).every(([key, values]) => key === "owned" || values.length === 0)) {
    return { error: "Answer at least one question, so we know what to suggest." };
  }
  const supabase = await createClient();
  const { error } = await supabase.from("quiz_answers").upsert({ wedding_id: wedding.id, answers: input.data });
  if (error) {
    console.error("Save quiz failed", error);
    return { error: GENERAL };
  }
  revalidatePath("/dashboard/ideas");
  redirect("/dashboard/ideas");
}

export async function addIdea(id: string): Promise<IdeaState> {
  await requireWedding("/dashboard/ideas");
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("add_gift_idea", { p_item: id });
  revalidatePath("/dashboard", "layout");
  if (error) {
    if (!MESSAGES[error.message]) console.error("Add idea failed", error);
    return { error: MESSAGES[error.message] ?? GENERAL };
  }
  return { giftId: String(data) };
}
