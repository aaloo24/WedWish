import "server-only";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { ACTIVE_STATUSES, GIFT_COLUMNS, type Gift, type GuestGift } from "@/lib/gifts";
import { ACTIVE_PLEDGES, canJoin, type GroupProgress } from "@/lib/groups";
import { getGuest } from "@/lib/guest-session";
import { getLock, hasDoorPass } from "@/lib/page-lock";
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
  reservation_days: number;
  status: "draft" | "active" | "closed";
};

/**
 * A wedding, before deciding who may see it. This uses the secret key, so list only
 * columns that are safe for everyone. A draft is found only by its own couple.
 */
export const findWedding = cache(async (slug: string) => {
  if (!/^[a-z0-9-]{1,60}$/.test(slug)) notFound();
  const { data: wedding, error } = await createAdminClient()
    .from("weddings")
    .select("id,slug,first_name,second_name,wedding_date,venue,welcome_message,photo_path,reservation_days,status")
    .eq("slug", slug)
    .maybeSingle<GuestWedding>();
  if (error) throw new Error(`Could not load the wedding page: ${error.message}`);
  if (!wedding) notFound();
  if (wedding.status === "draft" && !(await isOwn(wedding.id))) notFound();
  return wedding;
});

const isOwn = async (weddingId: string) => Boolean(await getUser()) && (await getMyWedding())?.id === weddingId;

/** Why this visitor must stop at the door, or null when they may come in. */
export const stoppedBy = cache(async (slug: string): Promise<"closed" | "password" | null> => {
  const wedding = await findWedding(slug);
  if (wedding.status === "closed") return (await isOwn(wedding.id)) ? null : "closed";
  const lock = await getLock(wedding.id);
  if (!lock || (await hasDoorPass(lock)) || (await getGuest(wedding.id)) || (await isOwn(wedding.id))) return null;
  return "password";
});

/** A wedding page for a visitor who may see it. Anyone else is sent to the door. */
export const loadWedding = cache(async (slug: string) => {
  const wedding = await findWedding(slug);
  if (await stoppedBy(slug)) redirect(`/wedding/${slug}/door`);
  return wedding;
});

/** Where guests send money. Load this only for guests whose email is confirmed, and never on the public page. */
export async function loadUpi(weddingId: string) {
  const { data, error } = await createAdminClient()
    .from("weddings")
    .select("upi_id,upi_name")
    .eq("id", weddingId)
    .single<{ upi_id: string | null; upi_name: string | null }>();
  if (error) throw new Error(`Could not load the payment details: ${error.message}`);
  return data.upi_id ? { id: data.upi_id, name: data.upi_name } : null;
}

export async function loadGroups(weddingId: string) {
  const { data, error } = await createAdminClient().rpc("group_progress", { p_wedding: weddingId });
  if (error) throw new Error(`Could not load the group gifts: ${error.message}`);
  return new Map((data as GroupProgress[]).map((group) => [group.gift_id, group]));
}

/** The wishlist for one guest. Names of other guests are never loaded, so they cannot leak into the page. */
export async function loadGifts(weddingId: string, guestId: string | null): Promise<GuestGift[]> {
  const admin = createAdminClient();
  const [gifts, bookings, groups, pledges, upi] = await Promise.all([
    admin
      .from("gifts")
      .select(GIFT_COLUMNS)
      .eq("wedding_id", weddingId)
      .is("archived_at", null)
      .order("created_at", { ascending: true })
      .returns<Gift[]>(),
    admin
      .from("reservations")
      .select("gift_id,guest_id,status,expires_at")
      .eq("wedding_id", weddingId)
      .in("status", ACTIVE_STATUSES)
      .returns<{ gift_id: string; guest_id: string; status: string; expires_at: string | null }[]>(),
    loadGroups(weddingId),
    guestId
      ? admin.from("pledges").select("group_id").eq("guest_id", guestId).in("status", ACTIVE_PLEDGES).returns<{ group_id: string }[]>()
      : { data: [], error: null },
    loadUpi(weddingId),
  ]);
  const error = gifts.error ?? bookings.error ?? pledges.error;
  if (error) throw new Error(`Could not load the gifts: ${error.message}`);

  const now = Date.now();
  const holders = new Map(
    (bookings.data ?? [])
      // A reservation past its time no longer counts, even before the timer has cleared it.
      .filter(({ status, expires_at }) => status !== "reserved" || !expires_at || Date.parse(expires_at) > now)
      .map(({ gift_id, guest_id }) => [gift_id, guest_id]),
  );
  const joined = new Set((pledges.data ?? []).map(({ group_id }) => group_id));
  return (gifts.data ?? []).flatMap((gift): GuestGift[] => {
    // Without a UPI ID there is nowhere to send a cash gift.
    if (gift.kind === "cash") return upi ? [{ ...gift, state: "free" }] : [];
    if (gift.kind === "group") {
      const progress = groups.get(gift.id);
      if (!progress || progress.status === "cancelled") return [];
      const { group_id, target, pledged, status, closes_at } = progress;
      const state = joined.has(group_id) ? "yours" : canJoin(progress) ? "free" : "taken";
      return [{ ...gift, state, group: { target, pledged, status, closes_at } }];
    }
    const holder = holders.get(gift.id);
    return [{ ...gift, state: !holder ? "free" : holder === guestId ? "yours" : "taken" }];
  });
}
