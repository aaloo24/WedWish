"use client";

import { useActionState, useState } from "react";
import { FormError, SubmitButton } from "@/components/form-parts";
import { deleteGift, type GiftFormState } from "./actions";

export function DeleteGift({ id, title }: { id: string; title: string }) {
  const [state, action] = useActionState<GiftFormState>(deleteGift.bind(null, id), {});
  const [asking, setAsking] = useState(false);

  if (!asking) {
    return (
      <button type="button" onClick={() => setAsking(true)} className="button button-quiet justify-self-start">
        Remove this gift
      </button>
    );
  }
  return (
    <form action={action} className="grid gap-3 rounded-2xl bg-[#ffe1e0] p-5">
      <p className="font-medium">Remove {title} from your wishlist? This cannot be undone.</p>
      <FormError>{state.error}</FormError>
      <div className="flex flex-wrap gap-3">
        <SubmitButton>Yes, remove it</SubmitButton>
        <button type="button" onClick={() => setAsking(false)} className="button button-quiet">
          Keep it
        </button>
      </div>
    </form>
  );
}
