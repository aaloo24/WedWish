import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { SubmitButton } from "@/components/form-parts";
import { GiftPicture } from "@/components/gift-picture";
import { rupees, timeLeft, type Gift, type ReservationStatus } from "@/lib/gifts";
import { getGuest } from "@/lib/guest-session";
import { createAdminClient } from "@/lib/supabase/admin";
import { leave } from "../actions";
import { GuestShell } from "../guest-shell";
import { loadWedding } from "../load";
import { FindForm } from "./find-form";
import { loadMyMoney } from "./load-money";
import { MyGroup } from "./my-groups";
import { MyReservation } from "./my-reservation";

export const metadata: Metadata = { title: "My gifts", robots: { index: false } };

const RESULTS: Record<string, { text: string; good: boolean }> = {
  reserved: { text: "It is reserved for you. Buy it, then come back and tell us.", good: true },
  purchased: { text: "Thank you! We have told the couple.", good: true },
  cancelled: { text: "Your reservation is cancelled, and the gift is available to others.", good: true },
  taken: { text: "Another guest reserved that gift just before you. Please choose a different one.", good: false },
  too_many_reservations: { text: "You are already holding 5 gifts. Confirm or cancel one first.", good: false },
  pledged: { text: "Your share is saved. You pay nothing until the group is ready.", good: true },
  withdrawn: { text: "You have left the group.", good: true },
  claimed: { text: "Thank you! We have asked the couple to check their bank and confirm.", good: true },
  amount_too_high: { text: "Another guest pledged just before you, so less is needed now. Please choose a smaller share.", good: false },
  amount_too_low: { text: "Your share was too small. Please try again.", good: false },
  already_paid: { text: "You have already paid for this gift, so your share did not change.", good: false },
  group_not_open: { text: "That group filled up or closed just before you joined. Please choose a different gift.", good: false },
  gift_not_available: { text: "That gift is no longer on the wishlist. Please choose a different one.", good: false },
};

type Booking = { id: string; gift_id: string; status: ReservationStatus; expires_at: string | null };

export default async function MyGiftsPage({ params, searchParams }: PageProps<"/wedding/[slug]/my-gifts">) {
  const { slug } = await params;
  const { result } = await searchParams;
  const wedding = await loadWedding(slug);
  if (wedding.status !== "active") redirect(`/wedding/${slug}`);
  const guest = await getGuest(wedding.id);
  const names = `${wedding.first_name} & ${wedding.second_name}`;

  if (!guest) {
    return (
      <GuestShell slug={slug} names={names}>
        <section className="grid gap-4 rounded-3xl bg-card p-6 shadow-lift sm:p-8">
          <h1 className="text-3xl">Find my gifts</h1>
          <p>Enter the email you used, and we will send you a link to your gifts.</p>
          <FindForm slug={slug} />
        </section>
      </GuestShell>
    );
  }

  const admin = createAdminClient();
  const [{ data: bookings, error }, money, thanks] = await Promise.all([
    admin
      .from("reservations")
      .select("id,gift_id,status,expires_at")
      .eq("guest_id", guest.id)
      .order("created_at", { ascending: false })
      .returns<Booking[]>(),
    loadMyMoney(wedding.id, guest.id),
    admin.from("thank_yous").select("note").eq("guest_id", guest.id).maybeSingle<{ note: string }>(),
  ]);
  if (thanks.error) throw new Error(`Could not load your gifts: ${thanks.error.message}`);
  if (error) throw new Error(`Could not load your gifts: ${error.message}`);
  const gifts = bookings.length
    ? await admin
        .from("gifts")
        .select("id,title,price,product_url,image_path,art")
        .in("id", [...new Set(bookings.map((booking) => booking.gift_id))])
        .returns<Pick<Gift, "id" | "title" | "price" | "product_url" | "image_path" | "art">[]>()
    : { data: [], error: null };
  if (gifts.error) throw new Error(`Could not load your gifts: ${gifts.error.message}`);
  const byId = new Map((gifts.data ?? []).map((gift) => [gift.id, gift]));

  const now = new Date();
  const items = bookings.flatMap((booking) => {
    const gift = byId.get(booking.gift_id);
    const late = booking.status === "reserved" && booking.expires_at && new Date(booking.expires_at) <= now;
    return gift ? [{ ...booking, gift, status: late ? ("expired" as const) : booking.status }] : [];
  });
  const active = items.filter((item) => !["cancelled", "expired"].includes(item.status));
  const past = items.filter((item) => ["cancelled", "expired"].includes(item.status));
  const pledges = money.pledges.filter(({ status }) => status !== "cancelled");
  const stopped = money.pledges.filter(({ status, gift }) => status === "cancelled" && !pledges.some((pledge) => pledge.gift.id === gift.id));
  const notice = typeof result === "string" ? RESULTS[result] : undefined;

  return (
    <GuestShell slug={slug} names={names}>
      <h1 className="text-[clamp(30px,5vw,42px)]">My gifts</h1>
      {notice && (
        <p role="status" className={`rounded-2xl px-5 py-4 font-medium ${notice.good ? "bg-honey" : "bg-[#ffd3d4]"}`}>
          {notice.text}
        </p>
      )}
      {thanks.data && (
        <section className="grid gap-2 rounded-3xl bg-[linear-gradient(120deg,#ffd9d3,#ffe4c4)] p-6 sm:p-8">
          <h2 className="text-2xl">
            {wedding.first_name} and {wedding.second_name} thank you
          </h2>
          {thanks.data.note && <p className="[overflow-wrap:anywhere] whitespace-pre-line">{thanks.data.note}</p>}
        </section>
      )}
      {active.length + pledges.length + money.cash.length === 0 && (
        <div className="grid justify-items-start gap-4 rounded-3xl bg-card p-6 shadow-soft sm:p-8">
          <p>You have not chosen a gift yet.</p>
          <Link href={`/wedding/${slug}`} className="button button-main">
            See the wishlist
          </Link>
        </div>
      )}
      <ul className="grid gap-4">
        {active.map(({ id, gift, status, expires_at }) => (
          <li key={id} className="grid overflow-hidden rounded-3xl bg-card shadow-soft sm:grid-cols-[220px_1fr]">
            <GiftPicture gift={gift} />
            <div className="grid content-center gap-3 p-5 sm:p-6">
              <h2 className="text-[22px] [overflow-wrap:anywhere]">{gift.title}</h2>
              <p className="font-semibold">About {rupees(gift.price ?? 0)}</p>
              {status === "reserved" && expires_at && (
                <>
                  <p>Reserved for you. You have {timeLeft(expires_at)} left to buy it.</p>
                  {gift.product_url && (
                    <a
                      href={gift.product_url}
                      target="_blank"
                      rel="noopener noreferrer nofollow"
                      className="flex min-h-11 items-center font-semibold text-wine underline"
                    >
                      Open it in the shop
                    </a>
                  )}
                  <MyReservation slug={slug} id={id} />
                </>
              )}
              {status === "purchased" && <p>You have told the couple that you bought this. Thank you!</p>}
              {status === "received" && <p>The couple has received this gift. Thank you!</p>}
            </div>
          </li>
        ))}
        {pledges.map((pledge) => (
          <MyGroup key={pledge.id} pledge={pledge} slug={slug} couple={`${wedding.first_name} and ${wedding.second_name}`} upi={money.upi} />
        ))}
        {money.cash.map(({ id, title, amount, status }) => (
          <li key={id} className="grid gap-2 rounded-3xl bg-card p-5 shadow-soft sm:p-6">
            <h2 className="text-[22px] [overflow-wrap:anywhere]">{title}</h2>
            <p className="font-semibold">You gave {rupees(amount)}</p>
            <p>
              {status === "claimed" && "The couple will confirm when they see the money."}
              {status === "confirmed" && "The couple has received your gift. Thank you!"}
              {status === "not_received" &&
                "The couple could not find this payment. Please check it in your UPI app, and speak to them."}
            </p>
          </li>
        ))}
      </ul>
      {past.length + stopped.length > 0 && (
        <details className="rounded-2xl bg-card p-5">
          <summary className="min-h-8 cursor-pointer font-semibold">Earlier gifts</summary>
          <ul className="mt-3 grid gap-2">
            {past.map(({ id, gift, status }) => (
              <li key={id} className="[overflow-wrap:anywhere]">
                {gift.title}: {status === "expired" ? "time ran out" : "cancelled"}
              </li>
            ))}
            {stopped.map(({ id, gift, amount }) => (
              <li key={id} className="[overflow-wrap:anywhere]">
                {gift.title}: the couple cancelled your {rupees(amount)} pledge, so please do not pay
              </li>
            ))}
          </ul>
        </details>
      )}
      <form action={leave.bind(null, slug)} className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[15px]">
        <span className="[overflow-wrap:anywhere]">
          You are {guest.name} ({guest.email}).
        </span>
        <SubmitButton className="button-quiet">This is not me</SubmitButton>
      </form>
    </GuestShell>
  );
}
