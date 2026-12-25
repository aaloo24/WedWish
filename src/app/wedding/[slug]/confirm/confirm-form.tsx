"use client";

import Link from "next/link";
import { useActionState } from "react";
import { FormError, SubmitButton } from "@/components/form-parts";
import { openGuestLink, type GuestState } from "../actions";

export function ConfirmForm({ slug, token }: { slug: string; token: string }) {
  const [state, action] = useActionState<GuestState>(openGuestLink.bind(null, slug, token), {});
  return (
    <form action={action} className="grid gap-4">
      <FormError>{state.error}</FormError>
      {state.error ? (
        <Link href={`/wedding/${slug}/my-gifts`} className="button button-quiet">
          Go to My gifts
        </Link>
      ) : (
        <SubmitButton>Confirm</SubmitButton>
      )}
    </form>
  );
}
