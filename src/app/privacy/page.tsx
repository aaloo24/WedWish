import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/icons";
import { CONTACT_EMAIL } from "@/lib/site";

export const metadata: Metadata = { title: "Privacy", description: "What WedWish keeps, who sees it, and how to remove it." };

const SECTIONS = [
  {
    title: "What we keep",
    points: [
      "Couples: your email, a scrambled form of your password, and what you put on your page, such as names, date, venue, photos and gifts. If you add a UPI ID, we keep that too.",
      "Guests: your name, your email, the gifts you choose, the amounts you pledge or say you have paid, and any message you write.",
      "Never: card numbers, bank passwords or UPI PINs. Payments go directly from the guest to the couple in their own UPI apps.",
    ],
  },
  {
    title: "Who sees it",
    points: [
      "The couple sees each guest's name, gifts, amounts and messages. They do not see a guest's email address.",
      "Other guests see only that a gift is taken. In a group gift, the other members see your name only if you ticked the box for it.",
      "Only guests who confirmed their email can see the couple's UPI ID.",
      "Uploaded photos are meant for guests. Anyone who has a photo's exact web address can open it, even if the page has a password.",
      "We do not sell your details, show adverts or use tracking tools.",
    ],
  },
  {
    title: "Companies that help us run WedWish",
    points: [
      "Supabase stores the database and photos. Netlify runs the website. An email service delivers our links. They handle your details for us, and keep short technical records, such as internet addresses, to run their services safely.",
    ],
  },
  {
    title: "Cookies",
    points: [
      "We use only the cookies the site needs: one that keeps a couple logged in, one that remembers a guest for up to 90 days, and one that remembers a page password for up to 90 days.",
    ],
  },
  {
    title: "How long we keep it",
    points: [
      "We keep a wedding's details until the couple deletes it. That removes the page, photos, guest names, emails, gifts and messages at once. Backup copies may remain for a short time after that.",
      "A couple can delete their wedding under Wedding page, and then their login too. We keep a record of any fee paid, without names.",
    ],
  },
];

export default function PrivacyPage() {
  return (
    <div className="gutter min-h-dvh pb-16">
      <header className="mx-auto max-w-[760px] py-6">
        <Link href="/" aria-label="WedWish home" className="inline-block">
          <Logo />
        </Link>
      </header>
      <main className="mx-auto grid max-w-[760px] gap-8">
        <div className="grid gap-2">
          <h1 className="text-[clamp(32px,5vw,48px)]">Your privacy</h1>
          <p className="text-soft">Last changed on 26 December 2026</p>
        </div>
        {SECTIONS.map(({ title, points }) => (
          <section key={title} className="grid gap-3">
            <h2 className="text-2xl">{title}</h2>
            {points.map((point) => (
              <p key={point}>{point}</p>
            ))}
          </section>
        ))}
        <section className="grid gap-3">
          <h2 className="text-2xl">See, correct or remove your details</h2>
          <p>
            Write to{" "}
            <a href={`mailto:${CONTACT_EMAIL}`} className="font-semibold [overflow-wrap:anywhere] text-wine underline">
              {CONTACT_EMAIL}
            </a>{" "}
            from the email address you used. Guests can ask us directly and do not need to go through the couple.
          </p>
        </section>
      </main>
    </div>
  );
}
