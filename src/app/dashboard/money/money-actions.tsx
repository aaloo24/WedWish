"use client";

import { useActionState, useState } from "react";
import { Field, FormError } from "@/components/form-parts";
import type { GroupStatus, PledgeStatus } from "@/lib/groups";
import { manageCashGift, manageGroup, managePledge, type MoneyState } from "./actions";

type PressProps = { value: string; label: string; look?: string; pending: boolean };

function Press({ value, label, look = "button-quiet", pending }: PressProps) {
  return (
    <button name="action" value={value} disabled={pending} className={`button ${look} px-4 disabled:opacity-60`}>
      {label}
    </button>
  );
}

export function PledgeActions({ id, status, collecting }: { id: string; status: PledgeStatus; collecting: boolean }) {
  const [state, action, pending] = useActionState<MoneyState, FormData>(managePledge.bind(null, id), {});
  const [asking, setAsking] = useState(false);
  return (
    <form action={action} className="grid gap-2">
      <FormError>{state.error}</FormError>
      {asking && <p className="text-[15px] font-medium">Remove this pledge? The guest gets an email asking them not to pay.</p>}
      <div className="flex flex-wrap gap-2 sm:justify-end">
        {status === "claimed" && <Press value="received" label="Money received" look="button-main" pending={pending} />}
        {status === "claimed" && <Press value="not_received" label="Not received" pending={pending} />}
        {status === "pledged" && collecting && !asking && <Press value="received" label="Money received" pending={pending} />}
        {asking && <Press value="remove" label="Yes, remove it" look="button-main" pending={pending} />}
        {status === "pledged" && (
          <button type="button" className="button button-quiet px-4" onClick={() => setAsking(!asking)}>
            {asking ? "Go back" : "Remove"}
          </button>
        )}
        {status === "paid" && <Press value="not_received" label="Undo" pending={pending} />}
      </div>
    </form>
  );
}

export function CashActions({ id, status }: { id: string; status: "claimed" | "confirmed" | "not_received" }) {
  const [state, action, pending] = useActionState<MoneyState, FormData>(manageCashGift.bind(null, id), {});
  return (
    <form action={action} className="grid gap-2">
      <FormError>{state.error}</FormError>
      <div className="flex flex-wrap gap-2 sm:justify-end">
        {status !== "confirmed" && (
          <Press value="received" label="Money received" look={status === "claimed" ? "button-main" : "button-quiet"} pending={pending} />
        )}
        {status !== "not_received" && (
          <Press value="not_received" label={status === "confirmed" ? "Undo" : "Not received"} pending={pending} />
        )}
      </div>
    </form>
  );
}

type GroupActionsProps = { id: string; status: GroupStatus; closesOn: string; pledged: string; full: boolean; anyone: boolean };

export function GroupActions({ id, status, closesOn, pledged, full, anyone }: GroupActionsProps) {
  const [state, action, pending] = useActionState<MoneyState, FormData>(manageGroup.bind(null, id), {});
  const [asking, setAsking] = useState<"accept" | "cancel" | null>(null);
  const canAccept = anyone && (status === "open" || status === "closed" || (status === "reached" && !full));
  const canDate = status === "open" || status === "closed" || status === "cancelled";
  if (status === "completed") return null;

  return (
    <div className="grid gap-4">
      {asking ? (
        <form action={action} className="grid gap-3 rounded-2xl bg-[#ffeee4] p-4">
          <p className="font-medium">
            {asking === "accept"
              ? `Accept ${pledged}? No more guests can join, and the guests in this group get an email to pay you.`
              : "Cancel this group gift? Its pledges end, the group gets an email, and guests no longer see it on your page."}
          </p>
          <FormError>{state.error}</FormError>
          <div className="flex flex-wrap gap-2">
            <Press value={asking} label={asking === "accept" ? `Yes, accept ${pledged}` : "Yes, cancel it"} look="button-main" pending={pending} />
            <button type="button" className="button button-quiet px-4" onClick={() => setAsking(null)}>
              Go back
            </button>
          </div>
        </form>
      ) : (
        <div className="flex flex-wrap gap-2">
          {canAccept && (
            <button
              type="button"
              className={`button px-4 ${status === "closed" ? "button-main" : "button-quiet"}`}
              onClick={() => setAsking("accept")}
            >
              Accept {pledged}
            </button>
          )}
          {status !== "cancelled" && (
            <button type="button" className="button button-quiet px-4" onClick={() => setAsking("cancel")}>
              Cancel this gift
            </button>
          )}
        </div>
      )}
      {canDate && !asking && (
        <form action={action} className="grid gap-3">
          <div className="flex flex-wrap items-end gap-3">
            <div className="w-full sm:w-56">
              <Field
                key={closesOn}
                label={status === "open" ? "Guests can join until" : "Open it again until"}
                name="closes_on"
                type="date"
                defaultValue={closesOn}
              />
            </div>
            <Press value={status === "open" ? "date" : "open"} label={status === "open" ? "Save date" : "Open again"} pending={pending} />
          </div>
          <FormError>{state.error}</FormError>
        </form>
      )}
    </div>
  );
}
