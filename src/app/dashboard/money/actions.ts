"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { sendUpdatesSoon } from "@/lib/email/updates";
import { requireUser } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";

export type MoneyState = { error?: string };

const GENERAL = "Something went wrong on our side. Please try again.";
const CHANGED = "This has just changed. Please look at it again.";
const MESSAGES: Record<string, string> = {
  group_not_found: CHANGED,
  group_changed: CHANGED,
  cash_gift_not_found: CHANGED,
  nothing_pledged: "Nobody has pledged yet, so there is nothing to accept.",
  upi_needed: "Add your UPI ID on the Wedding page tab first, so guests know where to pay.",
  group_has_payments:
    "A guest has already paid, so this gift cannot be cancelled. Return their money first, then mark it as not received.",
  date_in_past: "Choose a date from today onwards.",
};

async function run(name: string, details: Record<string, unknown>): Promise<MoneyState> {
  await requireUser("/dashboard/money");
  const supabase = await createClient();
  const { error } = await supabase.rpc(name, details);
  sendUpdatesSoon();
  revalidatePath("/dashboard", "layout");
  if (!error) return {};
  if (!MESSAGES[error.message]) console.error(`${name} failed`, error);
  return { error: MESSAGES[error.message] ?? GENERAL };
}

export async function manageGroup(id: string, _: MoneyState, form: FormData): Promise<MoneyState> {
  const action = String(form.get("action"));
  if (!["accept", "cancel", "open", "date"].includes(action)) return { error: "Choose what to do." };
  const date = z.union([z.literal(""), z.iso.date()]).safeParse(String(form.get("closes_on") ?? ""));
  if (!date.success) return { error: "Choose a real date, or leave it empty." };
  // Guests can join until the end of that day in India.
  const closesAt = date.data ? `${date.data}T23:59:59+05:30` : null;
  return run("manage_group", { p_group: id, p_action: action, p_closes_at: closesAt });
}

export async function managePledge(id: string, _: MoneyState, form: FormData): Promise<MoneyState> {
  const action = String(form.get("action"));
  if (!["received", "not_received", "remove"].includes(action)) return { error: "Choose what to do." };
  return run("manage_pledge", { p_pledge: id, p_action: action });
}

export async function manageCashGift(id: string, _: MoneyState, form: FormData): Promise<MoneyState> {
  return run("manage_cash_gift", { p_cash_gift: id, p_received: form.get("action") === "received" });
}
