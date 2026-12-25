"use client";

import { useActionState } from "react";
import { Field, FormError, FormSaved, SubmitButton } from "@/components/form-parts";
import { savePagePassword, type SaveState } from "../actions";

export function PasswordForm({ locked }: { locked: boolean }) {
  const [state, action] = useActionState<SaveState, FormData>(savePagePassword, {});
  return (
    <div className="grid max-w-[560px] gap-3">
      <form action={action} className="grid gap-4">
        <Field
          label={locked ? "New password" : "Password"}
          name="password"
          required
          minLength={6}
          maxLength={60}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          hint={
            locked
              ? "Changing it asks guests again, except those who already confirmed their email."
              : "At least 6 letters or numbers. Capital letters do not matter. Do not reuse your own password."
          }
        />
        <FormError>{state.error}</FormError>
        <FormSaved>{state.saved ? "The new password is on." : ""}</FormSaved>
        <SubmitButton>{locked ? "Change password" : "Turn on password"}</SubmitButton>
      </form>
      {locked && (
        <form action={action}>
          <input type="hidden" name="off" value="yes" />
          <SubmitButton className="button-quiet">Turn off password</SubmitButton>
        </form>
      )}
    </div>
  );
}
