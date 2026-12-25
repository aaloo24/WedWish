import type { Metadata } from "next";
import Link from "next/link";
import { CoupleBanner } from "@/components/couple-banner";
import { Logo, PinIcon } from "@/components/icons";
import { getGuest } from "@/lib/guest-session";
import { photoUrl } from "@/lib/photo-url";
import { GiftList } from "./gift-list";
import { loadGifts, loadWedding } from "./load";

export async function generateMetadata({ params }: PageProps<"/wedding/[slug]">): Promise<Metadata> {
  const wedding = await loadWedding((await params).slug);
  const title = `${wedding.first_name} and ${wedding.second_name}'s wedding`;
  const description = "See their wedding page and wishlist.";
  const photo = photoUrl(wedding.photo_path);
  return {
    title,
    description,
    robots: { index: false }, // found through the link, not through Google
    openGraph: { title, description, images: photo ? [photo] : ["/art/hero.webp"] },
  };
}

export default async function WeddingPage({ params }: PageProps<"/wedding/[slug]">) {
  const wedding = await loadWedding((await params).slug);
  const guest = await getGuest(wedding.id);
  const gifts = await loadGifts(wedding.id, guest?.id ?? null);
  const isOpen = wedding.status === "active";

  return (
    <>
      {!isOpen && (
        <p className="gutter bg-plum py-3 text-center font-medium text-white">
          {wedding.status === "closed" ? "Your page is closed, so only you can see it." : "Only you can see this page until you publish it."}{" "}
          <Link href="/dashboard" className="underline">
            Back to dashboard
          </Link>
        </p>
      )}
      <main>
        <CoupleBanner
          large
          firstName={wedding.first_name}
          secondName={wedding.second_name}
          date={wedding.wedding_date ?? ""}
          venue={wedding.venue}
          photo={photoUrl(wedding.photo_path)}
        />
        {(wedding.welcome_message || wedding.venue) && (
          <section className="gutter bg-card py-9 text-center">
            <div className="mx-auto grid max-w-[720px] justify-items-center gap-5">
              {wedding.welcome_message && (
                <p className="text-lg [overflow-wrap:anywhere] whitespace-pre-line">{wedding.welcome_message}</p>
              )}
              {wedding.venue && (
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(wedding.venue)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="button button-quiet"
                >
                  <PinIcon /> Open the venue in Google Maps
                </a>
              )}
            </div>
          </section>
        )}
        <section className="gutter py-[clamp(36px,5vw,64px)]">
          <div className="mx-auto grid max-w-[1240px] gap-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="grid gap-2">
                <h2 className="text-[clamp(28px,3.6vw,42px)]">Our wishlist</h2>
                <p className="text-lg text-soft">
                  Things that will help us build our new home. Only we see who gives what.
                </p>
              </div>
              {isOpen && (
                <Link href={`/wedding/${wedding.slug}/my-gifts`} className="button button-quiet">
                  My gifts
                </Link>
              )}
            </div>
            <GiftList gifts={gifts} slug={wedding.slug} isOpen={isOpen} />
          </div>
        </section>
      </main>
      <footer className="gutter border-t border-line py-7">
        <div className="mx-auto flex max-w-[1240px] flex-wrap items-center justify-center gap-x-8 gap-y-3">
          <Link href="/" aria-label="Made with WedWish">
            <Logo />
          </Link>
          <Link href="/privacy" className="flex min-h-11 items-center font-semibold text-wine underline">
            Privacy
          </Link>
        </div>
      </footer>
    </>
  );
}
