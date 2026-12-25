"use client";

import Link from "next/link";
import { useActionState, type ReactNode } from "react";
import { Field, FormError, SubmitButton } from "@/components/form-parts";
import { askToReserve, reserveNow, type GuestState } from "../../actions";
import { LinkNotice } from "../../link-notice";

type ReserveFormProps = {
  slug: string;
  giftId: string;
  waiting?: string;
  /** Extra fields shown above the name, given what was typed before an error. */
  extra?: (values: GuestState["values"]) => ReactNode;
};

export function ReserveForm({ slug, giftId, waiting = "The gift is not reserved until you do.", extra }: ReserveFormProps) {
  const [state, action] = useActionState<GuestState, FormData>(askToReserve.bind(null, slug, giftId), {});
  if (state.sent) {
    return (
      <div className="grid gap-3">
        <p className="font-semibold">One more step: open your link to finish. {waiting}</p>
        <LinkNotice sure email={state.values?.email} shownLink={state.sent.shownLink} />
      </div>
    );
  }
  return (
    <form action={action} className="grid gap-4">
      {extra?.(state.values)}
      <Field label="Your name" name="name" autoComplete="name" required maxLength={80} defaultValue={state.values?.name} />
      <Field
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
        required
        maxLength={254}
        defaultValue={state.values?.email}
        hint="We send you a link to finish. The couple does not see your email address."
      />
      <FormError>{state.error}</FormError>
      <SubmitButton>Send me the link</SubmitButton>
      <p className="text-sm text-soft">
        We use your name and email only for these gifts.{" "}
        <Link href="/privacy" target="_blank" className="font-semibold text-wine underline">
          Read about your privacy
        </Link>
      </p>
    </form>
  );
}

export function ReserveNow({ slug, giftId, name }: { slug: string; giftId: string; name: string }) {
  const [state, action] = useActionState<GuestState>(reserveNow.bind(null, slug, giftId), {});
  return (
    <form action={action} className="grid gap-4">
      <p className="[overflow-wrap:anywhere]">Reserving as {name}.</p>
      <FormError>{state.error}</FormError>
      <SubmitButton>Reserve this gift</SubmitButton>
    </form>
  );
}
