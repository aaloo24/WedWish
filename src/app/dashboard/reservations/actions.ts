"use server";

import { revalidatePath } from "next/cache";
import { sendUpdatesSoon } from "@/lib/email/updates";
import { requireUser } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";

const ACTIONS = ["extend", "release", "received", "not_received"];

export type ManageState = { error?: string };

export async function manageReservation(id: string, _: ManageState, form: FormData): Promise<ManageState> {
  await requireUser("/dashboard/reservations");
  const action = String(form.get("action"));
  if (!ACTIONS.includes(action)) return { error: "Choose what to do." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("manage_reservation", { p_reservation: id, p_action: action });
  sendUpdatesSoon();
  revalidatePath("/dashboard", "layout");
  if (!error) return {};
  if (error.message === "reservation_ended" || error.message === "reservation_not_found") {
    return { error: "This reservation has just changed. Please look at it again." };
  }
  console.error("Manage reservation failed", error);
  return { error: "Something went wrong on our side. Please try again." };
}
