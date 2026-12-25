import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { GiftPicture } from "@/components/gift-picture";
import { rupees } from "@/lib/gifts";
import { getGuest } from "@/lib/guest-session";
import { GuestShell } from "../../guest-shell";
import { loadGifts, loadWedding } from "../../load";
import { CashSection } from "./cash-section";
import { GroupSection } from "./group-section";
import { ReserveForm, ReserveNow } from "./reserve-form";

export const metadata: Metadata = { title: "Give a gift", robots: { index: false } };

export default async function ReservePage({ params, searchParams }: PageProps<"/wedding/[slug]/gift/[id]">) {
  const { slug, id } = await params;
  const { amount } = await searchParams;
  const wedding = await loadWedding(slug);
  if (wedding.status !== "active") redirect(`/wedding/${slug}`);
  const guest = await getGuest(wedding.id);
  const gifts = await loadGifts(wedding.id, guest?.id ?? null);
  const gift = gifts.find((item) => item.id === id);
  if (!gift) notFound();
  if (gift.state === "yours") redirect(`/wedding/${slug}/my-gifts`);

  const couple = `${wedding.first_name} and ${wedding.second_name}`;
  const price = gift.price ?? 0;
  const similar = gifts
    .filter((item) => item.state === "free" && item.kind === "single" && item.id !== gift.id)
    .sort((a, b) => Math.abs((a.price ?? 0) - price) - Math.abs((b.price ?? 0) - price))
    .slice(0, 3);

  return (
    <GuestShell slug={slug} names={`${wedding.first_name} & ${wedding.second_name}`}>
      <div className="grid overflow-hidden rounded-3xl bg-card shadow-lift sm:grid-cols-2">
        <div className={gift.state === "taken" && gift.kind === "single" ? "opacity-40" : ""}>
          <GiftPicture path={gift.image_path} title={gift.title} />
        </div>
        <div className="grid content-center gap-2 p-6">
          <h1 className="text-[28px] [overflow-wrap:anywhere]">{gift.title}</h1>
          <p className="text-lg font-semibold">{gift.price === null ? "Any amount" : `About ${rupees(price)}`}</p>
          {gift.description && <p className="[overflow-wrap:anywhere] whitespace-pre-line text-soft">{gift.description}</p>}
          {gift.product_url && (
            <a
              href={gift.product_url}
              target="_blank"
              rel="noopener noreferrer nofollow"
              className="flex min-h-11 items-center font-semibold text-wine underline"
            >
              See it in the shop
            </a>
          )}
        </div>
      </div>

      {gift.kind === "group" ? (
        <GroupSection gift={gift} slug={slug} couple={couple} guest={guest} />
      ) : gift.kind === "cash" ? (
        <CashSection
          giftId={gift.id}
          weddingId={wedding.id}
          slug={slug}
          couple={couple}
          known={Boolean(guest)}
          typed={typeof amount === "string" ? amount : null}
        />
      ) : gift.state === "taken" ? (
        <section className="grid gap-4 rounded-3xl bg-card p-6 shadow-soft sm:p-8">
          <h2 className="text-2xl">Another guest has reserved this gift</h2>
          {similar.length > 0 ? (
            <>
              <p>These are close in price and still available.</p>
              <ul className="grid gap-3 sm:grid-cols-3">
                {similar.map((item) => (
                  <li key={item.id}>
                    <Link href={`/wedding/${slug}/gift/${item.id}`} className="block overflow-hidden rounded-2xl bg-[#ffeee4]">
                      <GiftPicture path={item.image_path} title={item.title} />
                      <span className="grid gap-0.5 p-3 font-semibold [overflow-wrap:anywhere]">
                        {item.title}
                        <span>{rupees(item.price ?? 0)}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p>Go back to the wishlist to choose something else.</p>
          )}
        </section>
      ) : (
        <section className="grid gap-4 rounded-3xl bg-card p-6 shadow-soft sm:p-8">
          <h2 className="text-2xl">Reserve this gift</h2>
          <p>
            We hold it for you for {wedding.reservation_days === 1 ? "1 day" : `${wedding.reservation_days} days`} while you
            buy it. Only {couple} see your name.
          </p>
          {guest ? (
            <ReserveNow slug={slug} giftId={gift.id} name={guest.name} />
          ) : (
            <ReserveForm slug={slug} giftId={gift.id} />
          )}
        </section>
      )}
    </GuestShell>
  );
}
