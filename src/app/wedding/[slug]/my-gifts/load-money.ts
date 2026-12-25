import "server-only";
import type { Gift } from "@/lib/gifts";
import { ACTIVE_PLEDGES } from "@/lib/groups";
import { createAdminClient } from "@/lib/supabase/admin";
import { loadGroups, loadUpi } from "../load";
import type { MyPledge } from "./my-groups";

type PledgeRow = Pick<MyPledge, "id" | "amount" | "show_name_to_group" | "status"> & { group_id: string; guest_id: string };
export type MyCash = { id: string; gift_id: string; amount: number; status: "claimed" | "confirmed" | "not_received" };
type GiftRow = Pick<Gift, "id" | "title" | "image_path" | "art">;

/** One guest's pledges and cash gifts. Other members appear only by name, and only if they agreed to it. */
export async function loadMyMoney(weddingId: string, guestId: string) {
  const admin = createAdminClient();
  const [mine, cash] = await Promise.all([
    admin
      .from("pledges")
      .select("id,group_id,guest_id,amount,show_name_to_group,status")
      .eq("guest_id", guestId)
      .in("status", [...ACTIVE_PLEDGES, "cancelled"])
      .order("created_at", { ascending: false })
      .returns<PledgeRow[]>(),
    admin
      .from("cash_gifts")
      .select("id,gift_id,amount,status")
      .eq("guest_id", guestId)
      .order("created_at", { ascending: false })
      .returns<MyCash[]>(),
  ]);
  if (mine.error || cash.error) throw new Error(`Could not load your gifts: ${(mine.error ?? cash.error)?.message}`);
  if (mine.data.length + cash.data.length === 0) return { pledges: [], cash: [], upi: null };

  const active = mine.data.filter(({ status }) => status !== "cancelled");
  const [groups, upi, others] = await Promise.all([
    loadGroups(weddingId),
    loadUpi(weddingId),
    active.length
      ? admin
          .from("pledges")
          .select("group_id,guest_id")
          .in("group_id", active.map(({ group_id }) => group_id))
          .in("status", ACTIVE_PLEDGES)
          .eq("show_name_to_group", true)
          .limit(200)
          .returns<{ group_id: string; guest_id: string }[]>()
      : { data: [], error: null },
  ]);
  if (others.error) throw new Error(`Could not load your group: ${others.error.message}`);
  const friends = (others.data ?? []).filter(({ guest_id }) => guest_id !== guestId);
  const byGroup = new Map([...groups.values()].map((group) => [group.group_id, group]));
  const giftIds = [
    ...new Set([...cash.data.map(({ gift_id }) => gift_id), ...mine.data.flatMap(({ group_id }) => byGroup.get(group_id)?.gift_id ?? [])]),
  ];
  const [gifts, names] = await Promise.all([
    admin.from("gifts").select("id,title,image_path,art").in("id", giftIds).returns<GiftRow[]>(),
    friends.length
      ? admin
          .from("guests")
          .select("id,name")
          .in("id", friends.map(({ guest_id }) => guest_id))
          .returns<{ id: string; name: string }[]>()
      : { data: [], error: null },
  ]);
  if (gifts.error || names.error) throw new Error(`Could not load your gifts: ${(gifts.error ?? names.error)?.message}`);
  const giftById = new Map(gifts.data.map((gift) => [gift.id, gift]));
  const nameById = new Map((names.data ?? []).map(({ id, name }) => [id, name]));

  const pledges = mine.data.flatMap(({ id, group_id, amount, show_name_to_group, status }): MyPledge[] => {
    const group = byGroup.get(group_id);
    const gift = group && giftById.get(group.gift_id);
    if (!gift) return [];
    const members = friends.flatMap((friend) => (friend.group_id === group_id ? (nameById.get(friend.guest_id) ?? []) : []));
    return [{ id, amount, show_name_to_group, status, gift, group, members }];
  });
  return {
    pledges,
    cash: cash.data.map((item) => ({ ...item, title: giftById.get(item.gift_id)?.title ?? "Cash gift" })),
    upi,
  };
}
