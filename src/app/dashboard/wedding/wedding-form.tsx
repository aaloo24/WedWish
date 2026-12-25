"use client";

import { useActionState } from "react";
import { Field, FormError, FormSaved, SubmitButton, TextArea } from "@/components/form-parts";
import type { Wedding } from "@/lib/session";
import { saveWedding, type SaveState } from "../actions";

export function WeddingForm({ wedding }: { wedding: Wedding }) {
  const [state, action] = useActionState<SaveState, FormData>(saveWedding, {});
  const value = (
    name: "first_name" | "second_name" | "wedding_date" | "venue" | "welcome_message" | "reservation_days",
  ) => state.values?.[name] ?? String(wedding[name] ?? "");

  return (
    <form action={action} className="grid gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="First name" name="first_name" required maxLength={40} defaultValue={value("first_name")} />
        <Field label="Second name" name="second_name" required maxLength={40} defaultValue={value("second_name")} />
        <Field label="Wedding date" name="wedding_date" type="date" defaultValue={value("wedding_date")} />
        <Field label="Venue" name="venue" maxLength={120} defaultValue={value("venue")} hint="Guests can open this in Google Maps." />
      </div>
      <TextArea
        label="Welcome message"
        name="welcome_message"
        maxLength={1000}
        defaultValue={value("welcome_message")}
        hint="Guests see this under your names."
      />
      <Field
        label="Days to hold a reserved gift"
        name="reservation_days"
        type="number"
        min={1}
        max={60}
        required
        defaultValue={value("reservation_days")}
        hint="After this, the gift becomes available again unless the guest says they bought it. This applies to new reservations."
      />
      <FormError>{state.error}</FormError>
      <FormSaved>{state.saved ? "Your changes are saved." : ""}</FormSaved>
      <SubmitButton>Save details</SubmitButton>
    </form>
  );
}
