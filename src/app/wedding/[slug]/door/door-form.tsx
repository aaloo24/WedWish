"use client";

import { useActionState } from "react";
import { Field, FormError, SubmitButton } from "@/components/form-parts";
import { openDoor, type GuestState } from "../actions";

export function DoorForm({ slug }: { slug: string }) {
  const [state, action] = useActionState<GuestState, FormData>(openDoor.bind(null, slug), {});
  return (
    <form action={action} className="grid w-full gap-4 text-left">
      <Field
        label="Page password"
        name="password"
        required
        maxLength={60}
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
        hint="Capital letters do not matter."
      />
      <FormError>{state.error}</FormError>
      <SubmitButton>Open the page</SubmitButton>
    </form>
  );
}
