import { GiftPicture } from "@/components/gift-picture";
import { rupees, timeLeft, type Gift, type ReservationStatus } from "@/lib/gifts";
import { requireWedding } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import { ReservationActions } from "./reservation-actions";

type Booking = {
  id: string;
  gift_id: string;
  guest_id: string;
  status: ReservationStatus;
  expires_at: string | null;
};

export default async function ReservationsPage() {
  const wedding = await requireWedding("/dashboard/reservations");
  const supabase = await createClient();
  const [bookings, gifts, guests] = await Promise.all([
    supabase
      .from("reservations")
      .select("id,gift_id,guest_id,status,expires_at")
      .order("created_at", { ascending: false })
      .limit(500)
      .returns<Booking[]>(),
    supabase.from("gifts").select("id,title,price,image_path").returns<Pick<Gift, "id" | "title" | "price" | "image_path">[]>(),
    supabase.from("guests").select("id,name").limit(1000).returns<{ id: string; name: string }[]>(),
  ]);
  const error = bookings.error ?? gifts.error ?? guests.error;
  if (error) throw new Error(`Could not load the reservations: ${error.message}`);

  const giftById = new Map((gifts.data ?? []).map((gift) => [gift.id, gift]));
  const nameById = new Map((guests.data ?? []).map((guest) => [guest.id, guest.name]));
  const now = new Date();
  const items = (bookings.data ?? []).flatMap((booking) => {
    const gift = giftById.get(booking.gift_id);
    const late = booking.status === "reserved" && booking.expires_at && new Date(booking.expires_at) <= now;
    const status = late ? ("expired" as const) : booking.status;
    return gift ? [{ ...booking, status, gift, guest: nameById.get(booking.guest_id) ?? "A guest" }] : [];
  });
  const active = items.filter(({ status }) => status !== "cancelled" && status !== "expired");
  const past = items.filter(({ status }) => status === "cancelled" || status === "expired");

  return (
    <div className="grid gap-7">
      <h1 className="text-[clamp(30px,4vw,44px)]">Reservations</h1>
      {active.length === 0 && (
        <p className="rounded-3xl bg-card p-8 shadow-soft">
          {wedding.status === "active"
            ? "No gifts are reserved yet. When a guest reserves one, you will see their name here."
            : "Publish your page first. Then guests can reserve gifts, and you will see their names here."}
        </p>
      )}
      <ul className="grid gap-4">
        {active.map(({ id, gift, guest, status, expires_at }) => (
          <li
            key={id}
            className="grid grid-cols-[96px_1fr] items-center gap-x-4 gap-y-3 rounded-3xl bg-card p-4 shadow-soft md:grid-cols-[120px_1fr_auto]"
          >
            <div className="overflow-hidden rounded-2xl">
              <GiftPicture path={gift.image_path} title={gift.title} />
            </div>
            <div className="grid min-w-0 gap-1">
              <h2 className="font-sans text-lg font-semibold [overflow-wrap:anywhere]">{gift.title}</h2>
              <p className="[overflow-wrap:anywhere]">
                From <strong className="font-semibold">{guest}</strong>, about {rupees(gift.price ?? 0)}
              </p>
              <p className="text-[15px] text-soft">
                {status === "reserved" && `Reserved, ${expires_at ? timeLeft(expires_at) : "no time"} left to buy it`}
                {status === "purchased" && "Bought, on its way to you"}
                {status === "received" && "Received"}
              </p>
            </div>
            <div className="col-span-2 md:col-span-1">
              <ReservationActions id={id} status={status} guest={guest} days={wedding.reservation_days} />
            </div>
          </li>
        ))}
      </ul>
      {past.length > 0 && (
        <details className="rounded-2xl bg-card p-5 shadow-soft">
          <summary className="min-h-8 cursor-pointer font-semibold">Ended reservations ({past.length})</summary>
          <ul className="mt-3 grid gap-2">
            {past.map(({ id, gift, guest, status }) => (
              <li key={id} className="[overflow-wrap:anywhere]">
                {gift.title}, {guest}: {status === "expired" ? "time ran out" : "cancelled"}
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
