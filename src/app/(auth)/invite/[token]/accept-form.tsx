"use client";

import { useActionState } from "react";
import { FormError, SubmitButton } from "@/components/form-parts";
import { acceptInvite } from "./actions";

export function AcceptForm({ token }: { token: string }) {
  const [state, action] = useActionState(acceptInvite, {});
  return (
    <form action={action} className="grid gap-4">
      <input type="hidden" name="token" value={token} />
      <FormError>{state.error}</FormError>
      <SubmitButton>Join this wedding</SubmitButton>
    </form>
  );
}
