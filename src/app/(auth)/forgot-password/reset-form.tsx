"use client";

import { useActionState } from "react";
import { Field, FormError, SubmitButton } from "@/components/form-parts";
import { sendResetLink } from "../actions";
import { LinkSent } from "../link-sent";

export function ResetForm() {
  const [state, action] = useActionState(sendResetLink, {});
  if (state.sent) {
    return <LinkSent email={state.email} shownLink={state.sent.shownLink} action="Choose a new password" />;
  }
  return (
    <form action={action} className="grid gap-4">
      <Field label="Email" name="email" type="email" autoComplete="email" required defaultValue={state.email} />
      <FormError>{state.error}</FormError>
      <SubmitButton>Get a reset link</SubmitButton>
    </form>
  );
}
