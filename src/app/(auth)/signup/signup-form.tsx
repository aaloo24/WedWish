"use client";

import { useActionState } from "react";
import { Field, FormError, SubmitButton } from "@/components/form-parts";
import { signUp } from "../actions";
import { LinkSent } from "../link-sent";

export function SignupForm({ next }: { next: string }) {
  const [state, action] = useActionState(signUp, {});
  if (state.sent) return <LinkSent email={state.email} shownLink={state.sent.shownLink} action="Confirm my email" />;

  return (
    <form action={action} className="grid gap-4">
      <input type="hidden" name="next" value={next} />
      <Field label="Email" name="email" type="email" autoComplete="email" required defaultValue={state.email} />
      <Field
        label="Password"
        name="password"
        type="password"
        autoComplete="new-password"
        required
        minLength={8}
        hint="At least 8 characters."
      />
      <FormError>{state.error}</FormError>
      <SubmitButton>Create account</SubmitButton>
    </form>
  );
}
