"use client";

import { useActionState, useState } from "react";
import { FormError, SubmitButton, TextArea } from "@/components/form-parts";
import { CheckIcon } from "@/components/icons";
import { thankGuest, type ThanksState } from "./actions";

type ThanksFormProps = { id: string; name: string; due: boolean; thanked: boolean; note: string };

export function ThanksForm({ id, name, due, thanked, note }: ThanksFormProps) {
  const [state, action] = useActionState<ThanksState, FormData>(thankGuest.bind(null, id), {});
  const [writing, setWriting] = useState(false);

  if (writing) {
    return (
      <form action={action} className="col-span-full grid gap-3 rounded-2xl bg-[#ffeee4] p-4">
        <TextArea
          label={`Message to ${name} (optional)`}
          name="note"
          rows={3}
          maxLength={500}
          defaultValue={state.note ?? note}
          hint="They get it by email, and see it in My gifts on your wedding page."
        />
        <FormError>{state.error}</FormError>
        <div className="flex flex-wrap gap-3">
          <SubmitButton>Send thanks</SubmitButton>
          <button type="button" className="button button-quiet" onClick={() => setWriting(false)}>
            Go back
          </button>
        </div>
      </form>
    );
  }
  if (due) {
    return (
      <button type="button" className="button button-main px-4" onClick={() => setWriting(true)}>
        Say thank you<span className="sr-only"> to {name}</span>
      </button>
    );
  }
  if (!thanked) return null;
  return (
    <form action={action} className="flex flex-wrap items-center gap-2">
      <span className="flex items-center gap-1.5 rounded-full bg-honey px-3 py-1.5 font-semibold">
        <CheckIcon className="size-4" /> Thanked
      </span>
      <button type="button" className="button button-quiet px-4" onClick={() => setWriting(true)}>
        Change
      </button>
      <button name="action" value="undo" className="button button-quiet px-4">
        Undo
      </button>
      <FormError>{state.error}</FormError>
    </form>
  );
}
