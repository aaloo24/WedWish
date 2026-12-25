import Image from "next/image";
import Link from "next/link";
import { CouplePreview } from "@/components/couple-preview";
import { GiftScene } from "@/components/gift-scene";
import { CheckIcon } from "@/components/icons";
import { SiteHeader } from "@/components/site-header";

const PROMISES = [
  "Build your wishlist",
  "Guests reserve gifts privately",
  "Give big gifts together",
  "Gift ideas matched to you",
];

const FACTS = [
  { title: "1,000", text: "guests per wedding" },
  { title: "7 days", text: "to buy a reserved gift" },
  { title: "Private", text: "only you see who gave what" },
];

const STEPS = [
  {
    art: "linen",
    size: [520, 440],
    tint: "bg-[#ffd3d4]",
    title: "Build your wishlist",
    text: "Add gifts yourselves, or answer seven quick questions and pick from ideas.",
  },
  {
    art: "mini",
    size: [360, 360],
    tint: "bg-peach",
    title: "Share it with guests",
    text: "Send the link on WhatsApp, or print the QR code on your invitation card.",
  },
  {
    art: "trip",
    size: [520, 440],
    tint: "bg-honey",
    title: "Open the surprises",
    text: "You get a notification for every gift. Other guests only see that it is taken.",
  },
];

export default function HomePage() {
  return (
    <>
      <SiteHeader />
      <main>
        <section className="gutter relative overflow-hidden bg-[radial-gradient(60%_70%_at_78%_42%,#fff3d2,rgb(255_235_200/0)_70%),radial-gradient(50%_60%_at_12%_8%,#fcc4cc,rgb(252_196_204/0)_70%),linear-gradient(160deg,#ffe0dc,#ffe6d3_55%,#ffd9c0)]">
          <div className="mx-auto grid max-w-[1240px] items-center lg:min-h-[660px] lg:grid-cols-[45fr_55fr]">
            <div className="relative z-1 grid justify-items-start gap-5 pt-8 lg:gap-6 lg:py-10">
              <h1 className="text-[clamp(38px,5vw,66px)] leading-[1.05] text-[#7a1a3d]">
                Your dream wedding. Your perfect gifts.
              </h1>
              <p className="max-w-[27em] text-lg text-[#6a3a48]">
                Make a beautiful wedding page, list the gifts you would love, and let family and friends be part of
                your new beginning.
              </p>
              <ul className="hidden gap-3 font-medium sm:grid">
                {PROMISES.map((promise) => (
                  <li key={promise} className="flex items-center gap-3">
                    <CheckIcon className="size-5 text-[#a4600f]" />
                    {promise}
                  </li>
                ))}
              </ul>
              <div className="flex flex-wrap gap-3">
                <a href="#preview" className="button button-main">
                  Try it with your photo
                </a>
                <Link href="/signup" className="button button-quiet">
                  Create your page
                </Link>
              </div>
              <p className="text-[15px] font-medium text-[#7a3f3a]">Tap the gift box to open it.</p>
            </div>
            <div className="-mx-[max(5vw,16px)] lg:-mr-10 lg:-ml-12">
              <GiftScene />
            </div>
          </div>
        </section>

        <section
          aria-label="WedWish at a glance"
          className="gutter bg-[linear-gradient(90deg,#ffdf9b,#ffc99b_50%,#f9b4b6)]"
        >
          <dl className="mx-auto grid max-w-[1240px] grid-cols-3 gap-3 py-7 sm:gap-5">
            {FACTS.map(({ title, text }) => (
              <div key={title}>
                <dt className="font-serif text-[clamp(24px,3vw,36px)] leading-tight font-medium text-plum">{title}</dt>
                <dd className="text-sm font-medium text-[#5f2b35] sm:text-base">{text}</dd>
              </div>
            ))}
          </dl>
        </section>

        <CouplePreview />

        <section id="how" className="gutter bg-card py-[clamp(44px,6vw,84px)]">
          <div className="mx-auto max-w-[1240px]">
            <h2 className="text-[clamp(28px,3.6vw,42px)]">Three steps, one link</h2>
            <ol className="mt-9 grid gap-[22px] md:grid-cols-3">
              {STEPS.map(({ art, size: [width, height], tint, title, text }) => (
                <li key={art} className={`grid content-start gap-2 rounded-[22px] px-6 pt-3.5 pb-7 ${tint}`}>
                  <Image
                    src={`/art/${art}.webp`}
                    alt=""
                    width={width}
                    height={height}
                    className="h-[170px] w-full object-contain"
                  />
                  <h3 className="text-[21px]">{title}</h3>
                  <p>{text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section
          id="pricing"
          className="gutter bg-[linear-gradient(120deg,#8a1c46,#b8446a_60%,#c2543f)] py-[clamp(44px,6vw,84px)] text-white"
        >
          <div className="mx-auto flex max-w-[1240px] flex-wrap items-center justify-between gap-7">
            <div>
              <h2 className="text-[clamp(36px,5vw,60px)]">₹5,000 per wedding</h2>
              <p className="mt-3 max-w-[34em] text-lg">
                One payment covers your page, your wishlist and up to 1,000 guests. Have a coupon? You can add it when
                you create your page.
              </p>
            </div>
            <Link href="/signup" className="button button-honey">
              Create your page
            </Link>
          </div>
        </section>
      </main>
      <footer className="gutter bg-plum py-7 text-[#ffe3dc]">
        <div className="mx-auto flex max-w-[1240px] flex-wrap items-center justify-between gap-x-8 gap-y-2">
          <p>WedWish. Your dream wedding, your perfect gifts.</p>
          <Link href="/privacy" className="flex min-h-11 items-center font-semibold underline">
            Privacy
          </Link>
        </div>
      </footer>
    </>
  );
}
