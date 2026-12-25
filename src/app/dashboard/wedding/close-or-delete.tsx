"use client";

import { useActionState, useState } from "react";
import { Field, FormError, SubmitButton } from "@/components/form-parts";
import { deleteWedding, setPageOpen, type SaveState } from "../actions";

export function CloseOrDelete({ names, status }: { names: string; status: "draft" | "active" | "closed" }) {
  const [openState, openAction] = useActionState<SaveState>(setPageOpen.bind(null, status === "closed"), {});
  const [state, action] = useActionState<SaveState, FormData>(deleteWedding, {});
  const [asking, setAsking] = useState(false);

  return (
    <section id="close" className="grid gap-6 rounded-3xl bg-card p-6 shadow-soft sm:p-8">
      {status !== "draft" && (
        <form action={openAction} className="grid justify-items-start gap-3">
          <h2 className="text-[22px]">{status === "closed" ? "Your page is closed" : "Close your page"}</h2>
          <p className="max-w-[44em] text-soft">
            {status === "closed"
              ? "Guests cannot open it. Everything is still here, and you can open it again."
              : "Guests can no longer open it, but you keep everything here. Useful after the wedding."}
          </p>
          <FormError>{openState.error}</FormError>
          <SubmitButton className="button-quiet">{status === "closed" ? "Open our page again" : "Close our page"}</SubmitButton>
        </form>
      )}
      <div className={`grid justify-items-start gap-3 ${status === "draft" ? "" : "border-t border-line pt-6"}`}>
        <h2 className="text-[22px]">Delete this wedding</h2>
        <p className="max-w-[44em] text-soft">
          This removes the page, photos, gifts, guest names and emails, reservations and payment notes, for both of you. Nobody
          can bring them back. Money already sent to your bank is not affected.
        </p>
        {asking ? (
          <form action={action} className="grid w-full max-w-[560px] gap-4 rounded-2xl bg-[#ffe1e0] p-5">
            <Field label={`Type "${names}" to confirm`} name="names" required autoComplete="off" maxLength={120} />
            <FormError>{state.error}</FormError>
            <div className="flex flex-wrap gap-3">
              <SubmitButton>Delete everything</SubmitButton>
              <button type="button" className="button button-quiet" onClick={() => setAsking(false)}>
                Keep it
              </button>
            </div>
          </form>
        ) : (
          <button type="button" className="button button-quiet" onClick={() => setAsking(true)}>
            Delete this wedding
          </button>
        )}
      </div>
    </section>
  );
}
