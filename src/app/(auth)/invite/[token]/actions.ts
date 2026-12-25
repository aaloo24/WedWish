"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";

const MESSAGES: Record<string, string> = {
  invite_not_valid: "This invite has expired or was already used. Ask your partner for a new link.",
  already_has_wedding: "This account already manages a wedding. Use a different email to join this one.",
  wedding_has_two_hosts: "This wedding already has two people managing it.",
};

export async function acceptInvite(_: { error?: string }, form: FormData): Promise<{ error?: string }> {
  await requireUser();
  const token = String(form.get("token") ?? "");
  const supabase = await createClient();
  const { error } = await supabase.rpc("accept_host_invite", { p_token: token });
  if (error) {
    const known = MESSAGES[error.message];
    if (!known) console.error("Accept invite failed", error);
    return { error: known ?? "Something went wrong on our side. Please try again." };
  }
  revalidatePath("/dashboard");
  redirect("/dashboard");
}
