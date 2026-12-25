"use client";

import Link from "next/link";
import { useActionState } from "react";
import { FormError, SubmitButton } from "@/components/form-parts";
import { CheckIcon } from "@/components/icons";
import { addIdea, type IdeaState } from "./actions";

export function AddIdea({ id, title, giftId }: { id: string; title: string; giftId: string | null }) {
  const [state, action] = useActionState<IdeaState>(addIdea.bind(null, id), {});
  if (giftId) {
    return (
      <div role="status" className="mt-auto grid gap-1">
        <p className="popup flex min-h-12 items-center justify-center gap-2 rounded-[14px] bg-honey px-2 text-center font-semibold">
          <CheckIcon /> On your wishlist
        </p>
        <Link href={`/dashboard/gifts/${giftId}`} className="flex min-h-11 items-center justify-center font-semibold text-wine underline">
          Change it<span className="sr-only">: {title}</span>
        </Link>
      </div>
    );
  }
  return (
    <form action={action} aria-label={title} className="mt-auto grid gap-2">
      <FormError>{state.error}</FormError>
      <SubmitButton className="button-main px-3">Add to wishlist</SubmitButton>
    </form>
  );
}
