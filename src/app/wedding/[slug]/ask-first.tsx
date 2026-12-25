"use client";

import { useActionState, useState, type ReactNode } from "react";
import { FormError, SubmitButton } from "@/components/form-parts";
import type { GuestState } from "./actions";

type AskFirstProps = {
  action: (state: GuestState, form: FormData) => Promise<GuestState>;
  label: string;
  question: string;
  yes: string;
  look?: string;
  /** Fields that stay visible above the button. */
  children?: ReactNode;
};

/** A button that asks "are you sure" in the page before it does something. */
export function AskFirst({ action, label, question, yes, look = "button-main", children }: AskFirstProps) {
  const [state, submit] = useActionState<GuestState, FormData>(action, {});
  const [asking, setAsking] = useState(false);
  return (
    <form
      // Pressing Enter in a field must ask first too.
      onSubmit={(event) => {
        if (asking) return;
        event.preventDefault();
        setAsking(true);
      }}
      action={submit}
      className="grid justify-items-start gap-3"
    >
      {children}
      {asking ? (
        <div className="grid w-full gap-3 rounded-2xl bg-[#ffeee4] p-4">
          <p className="font-medium [overflow-wrap:anywhere]">{question}</p>
          <FormError>{state.error}</FormError>
          <div className="flex flex-wrap gap-3">
            <SubmitButton>{yes}</SubmitButton>
            <button type="button" className="button button-quiet" onClick={() => setAsking(false)}>
              Go back
            </button>
          </div>
        </div>
      ) : (
        <button type="submit" className={`button ${look}`}>
          {label}
        </button>
      )}
    </form>
  );
}
