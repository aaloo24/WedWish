import Link from "next/link";
import { ProgressBar } from "@/components/progress-bar";
import { rupees, type Gift } from "@/lib/gifts";
import { ACTIVE_PLEDGES, isCollecting, type GroupProgress, type GroupStatus, type PledgeStatus } from "@/lib/groups";
import { requireWedding } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import { CashActions, GroupActions, PledgeActions } from "./money-actions";

type Pledge = { id: string; group_id: string; guest_id: string; amount: number; status: PledgeStatus };
type Cash = {
  id: string;
  gift_id: string;
  guest_id: string;
  amount: number;
  note: string;
  status: "claimed" | "confirmed" | "not_received";
};

const PLEDGE_TEXT: Partial<Record<PledgeStatus, string>> = {
  pledged: "Pledged",
  claimed: "Says they have paid. Check your bank.",
  paid: "Received",
};
const CASH_TEXT = { claimed: "Says they have paid. Check your bank.", confirmed: "Received", not_received: "Not received" };

function groupText(status: GroupStatus, paid: number, full: boolean) {
  switch (status) {
    case "open":
      return "Guests can join.";
    case "closed":
      return "The date passed before the target was reached. Accept what is pledged, cancel the gift, or open it again.";
    case "reached":
      return full ? `Target reached. ${rupees(paid)} received so far.` : "Someone left after the target was reached, so there is room again.";
    case "accepted":
      return `You accepted this amount. ${rupees(paid)} received so far.`;
    case "completed":
      return `Complete. You received ${rupees(paid)}.`;
    case "cancelled":
      return "Cancelled. Guests do not see it.";
  }
}

/** A moment as a day in India, in the form a date field needs. */
const dateField = (moment: string | null) =>
  moment ? new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date(moment)) : "";

export default async function MoneyPage() {
  const wedding = await requireWedding("/dashboard/money");
  const supabase = await createClient();
  const [progress, pledges, cash, gifts, guests] = await Promise.all([
    supabase.rpc("group_progress", { p_wedding: wedding.id }),
    supabase
      .from("pledges")
      .select("id,group_id,guest_id,amount,status")
      .in("status", ACTIVE_PLEDGES)
      .order("created_at", { ascending: true })
      .limit(1000)
      .returns<Pledge[]>(),
    supabase
      .from("cash_gifts")
      .select("id,gift_id,guest_id,amount,note,status")
      .order("created_at", { ascending: false })
      .limit(1000)
      .returns<Cash[]>(),
    supabase
      .from("gifts")
      .select("id,title,kind,archived_at")
      .returns<(Pick<Gift, "id" | "title" | "kind"> & { archived_at: string | null })[]>(),
    supabase.from("guests").select("id,name").limit(1000).returns<{ id: string; name: string }[]>(),
  ]);
  const error = progress.error ?? pledges.error ?? cash.error ?? gifts.error ?? guests.error;
  if (error) throw new Error(`Could not load the group and cash gifts: ${error.message}`);

  const giftById = new Map((gifts.data ?? []).map((gift) => [gift.id, gift]));
  const nameById = new Map((guests.data ?? []).map(({ id, name }) => [id, name]));
  const groups = (progress.data as GroupProgress[]).flatMap((group) => {
    const gift = giftById.get(group.gift_id);
    if (!gift || gift.archived_at) return [];
    return [{ ...group, title: gift.title, members: (pledges.data ?? []).filter(({ group_id }) => group_id === group.group_id) }];
  });
  const cashGifts = cash.data ?? [];
  const received = cashGifts.reduce((sum, { amount, status }) => sum + (status === "confirmed" ? amount : 0), 0);
  const usesMoney = [...giftById.values()].some(({ kind, archived_at }) => kind !== "single" && !archived_at);

  return (
    <div className="mx-auto grid max-w-[900px] gap-7">
      <div className="grid gap-2">
        <h1 className="text-[clamp(30px,4vw,44px)]">Group and cash gifts</h1>
        <p className="text-soft">Guests pay you directly by UPI. Press “Money received” only after you see it in your bank.</p>
      </div>
      {usesMoney && !wedding.upi_id && (
        <p className="rounded-2xl bg-honey p-5 font-medium">
          Add your UPI ID so guests can pay you.{" "}
          <Link href="/dashboard/wedding#upi" className="text-wine underline">
            Add it now
          </Link>
        </p>
      )}

      <section className="grid gap-4">
        <h2 className="text-2xl">Group gifts</h2>
        {groups.length === 0 && (
          <p className="rounded-3xl bg-card p-6 shadow-soft">
            To let guests share a costly gift, add it and choose “Guests give it together”.{" "}
            <Link href="/dashboard/gifts/new" className="font-semibold text-wine underline">
              Add a gift
            </Link>
          </p>
        )}
        {groups.map((group) => {
          const full = group.pledged >= group.target;
          return (
            <article key={group.group_id} className="grid gap-4 rounded-3xl bg-card p-5 shadow-soft sm:p-7">
              <h3 className="text-[22px] [overflow-wrap:anywhere]">{group.title}</h3>
              <ProgressBar value={group.pledged} target={group.target} label="pledged" />
              <p>{groupText(group.status, group.paid, full)}</p>
              {group.members.length > 0 && (
                <ul className="border-t border-line">
                  {group.members.map(({ id, guest_id, amount, status }) => (
                    <li key={id} className="grid gap-3 border-b border-line py-3 sm:grid-cols-[1fr_auto] sm:items-center">
                      <div className="min-w-0">
                        <p className="[overflow-wrap:anywhere]">
                          <strong className="font-semibold">{nameById.get(guest_id) ?? "A guest"}</strong>, {rupees(amount)}
                        </p>
                        <p className="text-[15px] text-soft">{PLEDGE_TEXT[status]}</p>
                      </div>
                      <PledgeActions key={status} id={id} status={status} collecting={isCollecting(group.status)} />
                    </li>
                  ))}
                </ul>
              )}
              <GroupActions
                key={group.status} // closes the question once it is answered
                id={group.group_id}
                status={group.status}
                closesOn={group.status === "open" ? dateField(group.closes_at) : ""}
                pledged={rupees(group.pledged)}
                full={full}
                anyone={group.members.length > 0}
              />
            </article>
          );
        })}
      </section>

      <section className="grid gap-4">
        <h2 className="text-2xl">Cash gifts{received > 0 && `: ${rupees(received)} received`}</h2>
        {cashGifts.length === 0 ? (
          <p className="rounded-3xl bg-card p-6 shadow-soft">
            {[...giftById.values()].some(({ kind, archived_at }) => kind === "cash" && !archived_at)
              ? "No cash gifts yet. When a guest says they have paid, you will see it here."
              : "To receive cash, add a gift and choose “Cash gift by UPI”. A honeymoon fund, for example."}
          </p>
        ) : (
          <ul className="overflow-hidden rounded-3xl bg-card px-5 shadow-soft sm:px-7">
            {cashGifts.map(({ id, gift_id, guest_id, amount, note, status }) => (
              <li key={id} className="grid gap-3 border-b border-line py-4 last:border-0 sm:grid-cols-[1fr_auto] sm:items-center">
                <div className="min-w-0">
                  <p className="[overflow-wrap:anywhere]">
                    <strong className="font-semibold">{nameById.get(guest_id) ?? "A guest"}</strong>, {rupees(amount)} for{" "}
                    {giftById.get(gift_id)?.title ?? "a cash gift"}
                  </p>
                  {note && <p className="mt-1 [overflow-wrap:anywhere] whitespace-pre-line">{note}</p>}
                  <p className="text-[15px] text-soft">{CASH_TEXT[status]}</p>
                </div>
                <CashActions id={id} status={status} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
