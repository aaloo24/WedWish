"use client";

import { useActionState, useState } from "react";
import { FormError, SubmitButton } from "@/components/form-parts";
import { changeMyReservation, type GuestState } from "../actions";

export function MyReservation({ slug, id }: { slug: string; id: string }) {
  const [state, action] = useActionState<GuestState, FormData>(changeMyReservation.bind(null, slug, id), {});
  const [asking, setAsking] = useState<"purchased" | "cancelled" | null>(null);

  if (!asking) {
    return (
      <div className="flex flex-wrap gap-3">
        <button type="button" className="button button-main" onClick={() => setAsking("purchased")}>
          I have bought it
        </button>
        <button type="button" className="button button-quiet" onClick={() => setAsking("cancelled")}>
          Cancel
        </button>
      </div>
    );
  }
  return (
    <form action={action} className="grid gap-3 rounded-2xl bg-[#ffeee4] p-4">
      <input type="hidden" name="action" value={asking} />
      <p className="font-medium">
        {asking === "purchased"
          ? "Have you paid for this gift? We will tell the couple it is on its way."
          : "Give this gift back? Another guest will be able to reserve it."}
      </p>
      <FormError>{state.error}</FormError>
      <div className="flex flex-wrap gap-3">
        <SubmitButton>{asking === "purchased" ? "Yes, I bought it" : "Yes, cancel it"}</SubmitButton>
        <button type="button" className="button button-quiet" onClick={() => setAsking(null)}>
          Go back
        </button>
      </div>
    </form>
  );
}
