import "server-only";
import { createClient } from "@/lib/supabase/server";

export type Notice = { id: string; message: string; created_at: string; read_at: string | null };
export type Latest = { unread: number; notices: (Pick<Notice, "id" | "message"> & { kind: string })[] };

/** How many notifications are unread, and the newest few. The privacy rules keep this to the couple's own wedding. */
export async function loadLatest(): Promise<Latest> {
  const supabase = await createClient();
  const { data, count, error } = await supabase
    .from("notifications")
    .select("id,kind,message", { count: "exact" })
    .is("read_at", null)
    .order("created_at", { ascending: false })
    .limit(5)
    .returns<Latest["notices"]>();
  if (error) throw new Error(`Could not load the notifications: ${error.message}`);
  return { unread: count ?? 0, notices: data };
}
