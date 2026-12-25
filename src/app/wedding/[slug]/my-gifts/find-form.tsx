"use client";

import { useActionState } from "react";
import { Field, FormError, SubmitButton } from "@/components/form-parts";
import { askForMyGifts, type GuestState } from "../actions";
import { LinkNotice } from "../link-notice";

export function FindForm({ slug }: { slug: string }) {
  const [state, action] = useActionState<GuestState, FormData>(askForMyGifts.bind(null, slug), {});
  if (state.sent) return <LinkNotice sure={false} email={state.values?.email} shownLink={state.sent.shownLink} />;
  return (
    <form action={action} className="grid gap-4">
      <Field label="Email" name="email" type="email" autoComplete="email" required defaultValue={state.values?.email} />
      <FormError>{state.error}</FormError>
      <SubmitButton>Send me the link</SubmitButton>
    </form>
  );
}
