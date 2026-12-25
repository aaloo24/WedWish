"use client";

import { useActionState } from "react";
import { Field, FormError, SubmitButton } from "@/components/form-parts";
import { logIn } from "../actions";

export function LoginForm({ next }: { next: string }) {
  const [state, action] = useActionState(logIn, {});
  return (
    <form action={action} className="grid gap-4">
      <input type="hidden" name="next" value={next} />
      <Field label="Email" name="email" type="email" autoComplete="email" required defaultValue={state.email} />
      <Field label="Password" name="password" type="password" autoComplete="current-password" required />
      <FormError>{state.error}</FormError>
      <SubmitButton>Log in</SubmitButton>
    </form>
  );
}
