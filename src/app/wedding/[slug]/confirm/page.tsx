import type { Metadata } from "next";
import { GuestShell } from "../guest-shell";
import { findWedding } from "../load";
import { ConfirmForm } from "./confirm-form";

export const metadata: Metadata = { title: "Finish", referrer: "same-origin", robots: { index: false } };

export default async function GuestConfirmPage({ params, searchParams }: PageProps<"/wedding/[slug]/confirm">) {
  const { slug } = await params;
  const { token } = await searchParams;
  const wedding = await findWedding(slug);
  return (
    <GuestShell slug={slug} names={`${wedding.first_name} & ${wedding.second_name}`}>
      <section className="grid gap-4 rounded-3xl bg-card p-6 shadow-lift sm:p-8">
        <h1 className="text-3xl">One last step</h1>
        <p>Press the button to confirm that this is your email.</p>
        <ConfirmForm slug={slug} token={typeof token === "string" ? token : ""} />
      </section>
    </GuestShell>
  );
}
