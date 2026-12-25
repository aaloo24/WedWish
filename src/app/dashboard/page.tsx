import Link from "next/link";
import { CoupleBanner } from "@/components/couple-banner";
import { ACTIVE_STATUSES, rupees } from "@/lib/gifts";
import { photoUrl } from "@/lib/photo-url";
import { getMyWedding, requireUser } from "@/lib/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { CreateWeddingForm } from "./create-wedding-form";
import { PartnerInvite } from "./partner-invite";
import { PublishForm } from "./publish-form";
import { ShareCard } from "./share-card";

export default async function DashboardPage() {
  await requireUser();
  const wedding = await getMyWedding();

  if (!wedding) {
    return (
      <div className="mx-auto grid max-w-[620px] gap-6">
        <div className="grid gap-2">
          <h1 className="text-[clamp(30px,4vw,44px)]">Tell us about your wedding</h1>
          <p className="text-lg text-soft">You can change all of this later.</p>
        </div>
        <div className="rounded-3xl bg-card p-6 shadow-soft sm:p-8">
          <CreateWeddingForm />
        </div>
      </div>
    );
  }

  const supabase = await createClient();
  const [hosts, gifts, bookings, pledges, cash, settings] = await Promise.all([
    supabase.from("wedding_hosts").select("user_id", { count: "exact", head: true }),
    supabase.from("gifts").select("id", { count: "exact", head: true }).is("archived_at", null),
    supabase.from("reservations").select("id", { count: "exact", head: true }).in("status", ACTIVE_STATUSES),
    supabase.from("pledges").select("id", { count: "exact", head: true }).eq("status", "claimed"),
    supabase.from("cash_gifts").select("id", { count: "exact", head: true }).eq("status", "claimed"),
    createAdminClient().from("settings").select("wedding_price").single<{ wedding_price: number }>(),
  ]);
  const problem = hosts.error ?? gifts.error ?? bookings.error ?? pledges.error ?? cash.error ?? settings.error;
  if (problem || !settings.data) throw new Error(`Could not load the dashboard: ${problem?.message}`);
  const toConfirm = (pledges.count ?? 0) + (cash.count ?? 0);
  const giftCount = gifts.count ?? 0;

  return (
    <div className="grid gap-7">
      <h1 className="text-[clamp(30px,4vw,44px)]">
        Welcome, {wedding.first_name} and {wedding.second_name}
      </h1>
      <div className="overflow-hidden rounded-3xl shadow-soft">
        <CoupleBanner
          firstName={wedding.first_name}
          secondName={wedding.second_name}
          date={wedding.wedding_date ?? ""}
          venue={wedding.venue}
          photo={photoUrl(wedding.photo_path)}
        />
      </div>

      {wedding.status === "active" && <ShareCard wedding={wedding} />}

      <div className="grid gap-6 md:grid-cols-2">
        {wedding.status === "draft" && (
          <section className="grid content-start gap-3 rounded-3xl bg-honey p-6 sm:p-8">
            <h2 className="text-[22px]">Open your page to guests</h2>
            <p>
              Your page is a draft, so only you can see it. Publishing costs {rupees(settings.data.wedding_price)} once.
              Online payment is not open yet, so you need a coupon for now.
            </p>
            <PublishForm />
            <a href={`/wedding/${wedding.slug}`} className="justify-self-start font-semibold text-wine underline">
              See how guests will see it
            </a>
          </section>
        )}
        <section className="grid content-start justify-items-start gap-3 rounded-3xl bg-card p-6 shadow-soft sm:p-8">
          <h2 className="text-[22px]">{giftCount === 1 ? "1 gift" : `${giftCount} gifts`} on your wishlist</h2>
          <p className="text-soft">
            {giftCount === 0 ? "Add gifts so your guests have something to choose from." : "Add more, or change a gift."}
          </p>
          <Link href={giftCount === 0 ? "/dashboard/gifts/new" : "/dashboard/gifts"} className="button button-main">
            {giftCount === 0 ? "Add a gift" : "Open the wishlist"}
          </Link>
        </section>
        {wedding.status === "active" && (
          <section className="grid content-start justify-items-start gap-3 rounded-3xl bg-pink p-6 sm:p-8">
            <h2 className="text-[22px]">
              {bookings.count === 1 ? "1 gift" : `${bookings.count ?? 0} gifts`} reserved by guests
            </h2>
            <p>See who is giving what, and give a guest more time if they need it.</p>
            <Link href="/dashboard/reservations" className="button button-main">
              Open reservations
            </Link>
          </section>
        )}
        {wedding.status === "active" && (
          <section className="grid content-start justify-items-start gap-3 rounded-3xl bg-peach p-6 sm:p-8">
            <h2 className="text-[22px]">
              {toConfirm === 0 ? "Group and cash gifts" : `${toConfirm} ${toConfirm === 1 ? "payment" : "payments"} to confirm`}
            </h2>
            <p>{toConfirm === 0 ? "Follow your group gifts and confirm the money guests send you." : "Guests say they have paid. Check your bank, then confirm."}</p>
            <Link href="/dashboard/money" className="button button-main">
              Open group and cash gifts
            </Link>
          </section>
        )}
        <section className="grid content-start gap-3 rounded-3xl bg-card p-6 shadow-soft sm:p-8">
          <h2 className="text-[22px]">Manage it together</h2>
          {(hosts.count ?? 0) >= 2 ? (
            <p>You both have access to this wedding.</p>
          ) : (
            <>
              <p className="text-soft">Invite your partner to add gifts and see reservations from their own account.</p>
              <PartnerInvite />
            </>
          )}
        </section>
      </div>
    </div>
  );
}
