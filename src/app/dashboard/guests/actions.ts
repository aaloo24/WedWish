"use server";

import { revalidatePath } from "next/cache";
import { sendUpdatesSoon } from "@/lib/email/updates";
import { requireUser } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";

export type ThanksState = { error?: string; note?: string };

const GENERAL = "Something went wrong on our side. Please try again.";

export async function thankGuest(id: string, _: ThanksState, form: FormData): Promise<ThanksState> {
  await requireUser("/dashboard/guests");
  const note = String(form.get("note") ?? "").replaceAll("\r\n", "\n");
  if (note.trim().length > 500) return { error: "Keep your message under 500 letters.", note };
  const supabase = await createClient();
  const { error } =
    form.get("action") === "undo"
      ? await supabase.from("thank_yous").delete().eq("guest_id", id)
      : await supabase.rpc("thank_guest", { p_guest: id, p_note: note });
  if (error) {
    if (error.message === "nothing_received") return { error: "Mark their gift as received first.", note };
    console.error("Thank guest failed", error);
    return { error: GENERAL, note };
  }
  sendUpdatesSoon();
  revalidatePath("/dashboard", "layout");
  return {};
}
