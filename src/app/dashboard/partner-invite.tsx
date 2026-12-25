"use client";

import { useActionState, useState } from "react";
import { FormError, SubmitButton } from "@/components/form-parts";
import { createPartnerLink, type InviteState } from "./actions";

export function PartnerInvite() {
  const [state, action] = useActionState<InviteState>(createPartnerLink, {});
  const [copied, setCopied] = useState(false);

  if (!state.link) {
    return (
      <form action={action} className="grid justify-items-start gap-3">
        <FormError>{state.error}</FormError>
        <SubmitButton>Create a link for my partner</SubmitButton>
      </form>
    );
  }

  const link = state.link;
  const message = `Let's manage our WedWish page together. Open this link to join: ${link}`;
  return (
    <div className="grid gap-3">
      <label className="grid gap-1.5 text-[15px] font-semibold">
        Link for your partner
        <input readOnly value={link} className="field" onFocus={(event) => event.target.select()} />
      </label>
      <p className="text-[15px] text-soft">
        It works once, for 7 days. Send it only to your partner, because it gives full access.
      </p>
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          className="button button-main"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(link);
              setCopied(true);
            } catch {
              setCopied(false); // the link stays visible, so it can be copied by hand
            }
          }}
        >
          {copied ? "Copied" : "Copy link"}
        </button>
        <a
          href={`https://wa.me/?text=${encodeURIComponent(message)}`}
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
