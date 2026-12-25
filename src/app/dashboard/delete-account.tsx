"use client";

import { useActionState, useState } from "react";
import { FormError, SubmitButton } from "@/components/form-parts";
import { deleteAccount, type SaveState } from "./actions";

export function DeleteAccount() {
  const [state, action] = useActionState<SaveState>(deleteAccount, {});
  const [asking, setAsking] = useState(false);
  if (!asking) {
    return (
      <button type="button" className="button button-quiet justify-self-start" onClick={() => setAsking(true)}>
        Delete my account
      </button>
    );
  }
  return (
    <form action={action} className="grid gap-3 rounded-2xl bg-[#ffe1e0] p-5">
      <p className="font-medium">Delete your login? You can sign up again later with the same email.</p>
      <FormError>{state.error}</FormError>
      <div className="flex flex-wrap gap-3">
        <SubmitButton>Yes, delete my account</SubmitButton>
        <button type="button" className="button button-quiet" onClick={() => setAsking(false)}>
          Keep it
        </button>
      </div>
    </form>
  );
}
