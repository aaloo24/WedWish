"use client";

import { useActionState } from "react";
import { CopyButton } from "@/components/copy-button";
import { FormError, SubmitButton } from "@/components/form-parts";
import { whatsappLink } from "@/lib/share";
import { createPartnerLink, type InviteState } from "./actions";

export function PartnerInvite() {
  const [state, action] = useActionState<InviteState>(createPartnerLink, {});

  if (!state.link) {
    return (
      <form action={action} className="grid justify-items-start gap-3">
        <FormError>{state.error}</FormError>
        <SubmitButton>Create a link for my partner</SubmitButton>
      </form>
    );
  }
  return (
    <div className="grid gap-3">
      <label className="grid gap-1.5 text-[15px] font-semibold">
        Link for your partner
        <input readOnly value={state.link} className="field" onFocus={(event) => event.target.select()} />
      </label>
      <p className="text-[15px] text-soft">
        It works once, for 7 days. Send it only to your partner, because it gives full access.
      </p>
      <div className="flex flex-wrap gap-3">
        <CopyButton text={state.link} />
        <a
          href={whatsappLink(`Let's manage our WedWish page together. Open this link to join: ${state.link}`)}
          target="_blank"
          rel="noopener noreferrer"
          className="button button-quiet"
        >
          Send on WhatsApp
        </a>
      </div>
    </div>
  );
}
