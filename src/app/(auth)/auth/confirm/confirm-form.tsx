"use client";

import { useActionState } from "react";
import { FormError, SubmitButton } from "@/components/form-parts";
import { confirmEmail } from "../../actions";

type ConfirmFormProps = { tokenHash: string; type: "signup" | "recovery"; next: string };

export function ConfirmForm({ tokenHash, type, next }: ConfirmFormProps) {
  const [state, action] = useActionState(confirmEmail, {});
  return (
    <form action={action} className="grid gap-4">
      <input type="hidden" name="token_hash" value={tokenHash} />
      <input type="hidden" name="type" value={type} />
      <input type="hidden" name="next" value={next} />
      <FormError>{state.error}</FormError>
      {state.error ? (
        <a href={type === "recovery" ? "/forgot-password" : "/signup"} className="button button-quiet">
          Get a new link
        </a>
      ) : (
        <SubmitButton>{type === "recovery" ? "Continue" : "Confirm and continue"}</SubmitButton>
      )}
    </form>
  );
}
