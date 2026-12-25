import "server-only";
import { notFound } from "next/navigation";
import { cache } from "react";
import { GIFT_COLUMNS, type Gift } from "@/lib/gifts";
import { getMyWedding, getUser } from "@/lib/session";
import { createAdminClient } from "@/lib/supabase/admin";

type GuestWedding = {
  id: string;
  slug: string;
  first_name: string;
  second_name: string;
  wedding_date: string | null;
  venue: string;
  welcome_message: string;
  photo_path: string | null;
  status: "draft" | "active" | "closed";
};

/**
 * A wedding page as guests may see it. This uses the secret key, so list only
 * columns that are safe for everyone. An unpublished page opens only for its own couple.
 */
export const loadWedding = cache(async (slug: string) => {
  if (!/^[a-z0-9-]{1,60}$/.test(slug)) notFound();
  const { data: wedding, error } = await createAdminClient()
    .from("weddings")
    .select("id,slug,first_name,second_name,wedding_date,venue,welcome_message,photo_path,status")
    .eq("slug", slug)
    .maybeSingle<GuestWedding>();
  if (error) throw new Error(`Could not load the wedding page: ${error.message}`);
  if (!wedding) notFound();
  if (wedding.status !== "active") {
    const own = (await getUser()) && (await getMyWedding());
    if (!own || own.id !== wedding.id) notFound();
  }
  return wedding;
});

export async function loadGifts(weddingId: string): Promise<Gift[]> {
  const { data, error } = await createAdminClient()
    .from("gifts")
    .select(GIFT_COLUMNS)
    .eq("wedding_id", weddingId)
    .order("created_at", { ascending: true })
    .returns<Gift[]>();
  if (error) throw new Error(`Could not load the gifts: ${error.message}`);
  return data;
}
