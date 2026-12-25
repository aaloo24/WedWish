"use client";

import { useActionState } from "react";
import { Field, FormError, SubmitButton } from "@/components/form-parts";
import { publishWedding, type SaveState } from "./actions";

export function PublishForm() {
  const [state, action] = useActionState<SaveState, FormData>(publishWedding, {});
  return (
    <form action={action} className="grid gap-4">
      <Field
        label="Coupon code"
        name="code"
        required
        maxLength={40}
        autoComplete="off"
        autoCapitalize="characters"
        defaultValue={state.values?.code}
      />
      <FormError>{state.error}</FormError>
      <SubmitButton>Publish our page</SubmitButton>
    </form>
  );
}
