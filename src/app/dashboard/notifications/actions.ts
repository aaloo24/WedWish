"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";

export async function markAllRead() {
  await requireUser("/dashboard/notifications");
  const supabase = await createClient();
  const { error } = await supabase
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .is("read_at", null);
  if (error) throw new Error(`Could not update the notifications: ${error.message}`);
  revalidatePath("/dashboard", "layout");
}
