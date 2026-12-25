"use client";

import { useActionState } from "react";
import { Field, FormError, SubmitButton } from "@/components/form-parts";
import { setNewPassword } from "../actions";

export function NewPasswordForm({ email }: { email: string }) {
  const [state, action] = useActionState(setNewPassword, {});
  return (
    <form action={action} className="grid gap-4">
      {/* Lets password managers save the new password against the right account. */}
      <input type="email" name="username" autoComplete="username" value={email} readOnly hidden />
      <Field
        label="New password"
        name="password"
        type="password"
        autoComplete="new-password"
        required
        minLength={8}
        hint="At least 8 characters."
      />
      <FormError>{state.error}</FormError>
      <SubmitButton>Save new password</SubmitButton>
    </form>
  );
}
