"use client";

import { useActionState, useState } from "react";
import { FormError } from "@/components/form-parts";
import type { ReservationStatus } from "@/lib/gifts";
import { manageReservation, type ManageState } from "./actions";

type ReservationActionsProps = { id: string; status: ReservationStatus; guest: string; days: number };

export function ReservationActions({ id, status, guest, days }: ReservationActionsProps) {
  const [state, action, pending] = useActionState<ManageState, FormData>(manageReservation.bind(null, id), {});
  const [asking, setAsking] = useState(false);

  const press = (value: string, label: string, look = "button-quiet") => (
    <button name="action" value={value} disabled={pending} className={`button ${look} px-4 disabled:opacity-60`}>
      {label}
    </button>
  );

  return (
    <form action={action} className="grid gap-3 md:max-w-[420px]">
      <FormError>{state.error}</FormError>
      {asking && status !== "received" ? (
        <>
          <p className="text-[15px] font-medium [overflow-wrap:anywhere]">
            Make this gift available again? {guest} is not told automatically, so please let them know.
          </p>
          <div className="flex flex-wrap gap-2">
            {press("release", "Yes, free this gift", "button-main")}
            <button type="button" className="button button-quiet px-4" onClick={() => setAsking(false)}>
              Go back
            </button>
          </div>
        </>
      ) : (
        <div className="flex flex-wrap gap-2 md:justify-end">
          {status === "received" ? (
            press("not_received", "Not received yet")
          ) : (
            <>
              {press("received", "We received it", "button-main")}
              {status === "reserved" && press("extend", `Give ${days === 1 ? "1 more day" : `${days} more days`}`)}
              <button type="button" className="button button-quiet px-4" onClick={() => setAsking(true)}>
                Free this gift
              </button>
            </>
          )}
        </div>
      )}
    </form>
  );
}
