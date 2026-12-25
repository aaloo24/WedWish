import type { Metadata } from "next";
import Image from "next/image";
import { redirect } from "next/navigation";
import { findWedding, stoppedBy } from "../load";
import { DoorForm } from "./door-form";

export async function generateMetadata({ params }: PageProps<"/wedding/[slug]/door">): Promise<Metadata> {
  const wedding = await findWedding((await params).slug);
  const title = `${wedding.first_name} and ${wedding.second_name}'s wedding`;
  return { title, robots: { index: false }, openGraph: { title, images: ["/art/hero.webp"] } };
}

/** Where guests stop when a page is closed or has a password. It shows the names and nothing else. */
export default async function DoorPage({ params }: PageProps<"/wedding/[slug]/door">) {
  const { slug } = await params;
  const wedding = await findWedding(slug);
  const reason = await stoppedBy(slug);
  if (!reason) redirect(`/wedding/${slug}`);

  return (
    <main className="gutter relative grid min-h-dvh place-items-center overflow-clip bg-[radial-gradient(60%_50%_at_50%_0,#ffedc4,rgb(255_237_196/0)),linear-gradient(160deg,#ffd9d9,#ffe5d2)] py-12">
      <Image src="/art/flora.webp" alt="" width={900} height={820} className="absolute -top-24 -right-24 w-[clamp(220px,34vw,460px)] rotate-[40deg]" />
      <Image src="/art/flora.webp" alt="" width={900} height={820} className="absolute -bottom-28 -left-24 w-[clamp(220px,34vw,460px)]" />
      <div className="relative grid w-full max-w-[460px] justify-items-center gap-5 rounded-3xl bg-card p-6 text-center shadow-lift sm:p-9">
        <Image src="/art/mini.webp" alt="" width={360} height={360} className="w-32" />
        <h1 className="font-script text-[clamp(38px,8vw,54px)] leading-tight [overflow-wrap:anywhere] text-[#7a1a3d]">
          {wedding.first_name} & {wedding.second_name}
        </h1>
        {reason === "closed" ? (
          <p>This wedding page is closed. Thank you for visiting. For anything about a gift, please speak to the couple.</p>
        ) : (
          <>
            <p>This page is for invited guests. Enter the password from the couple.</p>
            <DoorForm slug={slug} />
          </>
        )}
      </div>
    </main>
  );
}
