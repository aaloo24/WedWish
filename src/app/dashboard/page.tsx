import Link from "next/link";
import { CoupleBanner } from "@/components/couple-banner";
import { rupees } from "@/lib/gifts";
import { photoUrl } from "@/lib/photo-url";
import { getMyWedding, requireUser } from "@/lib/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { DeleteAccount } from "./delete-account";
import { CreateWeddingForm } from "./create-wedding-form";
import { NumbersCard, type Numbers } from "./numbers-card";
import { PartnerInvite } from "./partner-invite";
import { PublishForm } from "./publish-form";
import { ShareCard } from "./share-card";

const when = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" });

export default async function DashboardPage({ searchParams }: PageProps<"/dashboard">) {
  await requireUser();
  const wedding = await getMyWedding();

  if (!wedding) {
    return (
      <div className="mx-auto grid max-w-[620px] gap-6">
        {(await searchParams).deleted && (
          <p role="status" className="rounded-2xl bg-honey px-5 py-4 font-medium">
            Your wedding and everything in it is deleted. You can start a new one, or delete your account below.
          </p>
        )}
        <div className="grid gap-2">
          <h1 className="text-[clamp(30px,4vw,44px)]">Tell us about your wedding</h1>
          <p className="text-lg text-soft">You can change all of this later.</p>
        </div>
        <div className="rounded-3xl bg-card p-6 shadow-soft sm:p-8">
          <CreateWeddingForm />
        </div>
        <DeleteAccount />
      </div>
    );
  }

  const supabase = await createClient();
  const [hosts, counted, recent, settings] = await Promise.all([
    supabase.from("wedding_hosts").select("user_id", { count: "exact", head: true }),
    supabase.rpc("wedding_numbers", { p_wedding: wedding.id }),
    supabase
      .from("notifications")
      .select("id,message,created_at")
      .order("created_at", { ascending: false })
      .limit(4)
      .returns<{ id: string; message: string; created_at: string }[]>(),
    createAdminClient()
      .from("settings")
      .select("wedding_price,max_guests_per_wedding")
      .single<{ wedding_price: number; max_guests_per_wedding: number }>(),
  ]);
  const problem = hosts.error ?? counted.error ?? recent.error ?? settings.error;
  if (problem || !settings.data) throw new Error(`Could not load the dashboard: ${problem?.message}`);
  const numbers = counted.data as Numbers;
  const { gifts: giftCount, to_confirm: toConfirm } = numbers;
  const taken = numbers.reserved + numbers.purchased + numbers.received;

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

      {wedding.status === "closed" && (
        <p className="rounded-2xl bg-honey px-5 py-4 font-medium">
          Your page is closed, so guests cannot see it.{" "}
          <Link href="/dashboard/wedding#close" className="text-wine underline">
            Open it again
          </Link>
        </p>
      )}
      {wedding.status === "active" && (
        <>
          <NumbersCard numbers={numbers} guestLimit={settings.data.max_guests_per_wedding} />
          <ShareCard wedding={wedding} />
        </>
      )}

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
          <div className="flex flex-wrap gap-3">
            <Link href={giftCount === 0 ? "/dashboard/gifts/new" : "/dashboard/gifts"} className="button button-main">
              {giftCount === 0 ? "Add a gift" : "Open the wishlist"}
            </Link>
            <Link href="/dashboard/ideas" className="button button-quiet">
              Get gift ideas
            </Link>
          </div>
        </section>
        {wedding.status === "active" && (
          <section className="grid content-start justify-items-start gap-3 rounded-3xl bg-pink p-6 sm:p-8">
            <h2 className="text-[22px]">
              {taken === 1 ? "1 gift" : `${taken} gifts`} chosen by guests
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
        {wedding.status === "active" && recent.data && recent.data.length > 0 && (
          <section className="grid content-start gap-3 rounded-3xl bg-card p-6 shadow-soft sm:p-8">
            <h2 className="text-[22px]">Latest activity</h2>
            <ul>
              {recent.data.map(({ id, message, created_at }) => (
                <li key={id} className="border-b border-line py-2.5 last:border-0">
                  <p className="[overflow-wrap:anywhere]">{message}</p>
                  <time dateTime={created_at} className="text-sm text-soft">
                    {when.format(new Date(created_at))}
                  </time>
                </li>
              ))}
            </ul>
            <Link href="/dashboard/notifications" className="justify-self-start font-semibold text-wine underline">
              See all notifications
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
