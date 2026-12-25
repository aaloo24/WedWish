"use client";

import { useActionState } from "react";
import { Field, FormError, FormSaved, SubmitButton } from "@/components/form-parts";
import { saveUpi, type SaveState } from "../actions";

export function UpiForm({ id, name }: { id: string | null; name: string | null }) {
  const [state, action] = useActionState<SaveState, FormData>(saveUpi, {});
  return (
    <form action={action} className="grid gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="UPI ID"
          name="upi_id"
          maxLength={165}
          autoCapitalize="none"
          autoComplete="off"
          spellCheck={false}
          defaultValue={state.values?.upi_id ?? id ?? ""}
          hint="Like priya@okhdfcbank. You find it in your UPI app's profile."
        />
        <Field
          label="Name on that account"
          name="upi_name"
          maxLength={80}
          defaultValue={state.values?.upi_name ?? name ?? ""}
          hint="Guests compare this with the name in their app."
        />
      </div>
      <FormError>{state.error}</FormError>
      <FormSaved>{state.saved ? "Your payment details are saved." : ""}</FormSaved>
      <SubmitButton>Save payment details</SubmitButton>
    </form>
  );
}
