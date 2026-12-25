"use client";

import { useActionState, useSyncExternalStore } from "react";
import { Field, FormError, SubmitButton } from "@/components/form-parts";
import { getSavedPreview } from "@/lib/couple-preview";
import { createWedding, type WeddingFormState } from "./actions";

const noSubscription = () => () => {};

export function CreateWeddingForm() {
  const [state, action] = useActionState<WeddingFormState, FormData>(createWedding, {});
  // What they typed on the landing page, if anything. It is only known in the browser.
  const preview = useSyncExternalStore(noSubscription, getSavedPreview, () => null);
  const value = (name: string, fallback = "") => state.values?.[name] ?? fallback;

  return (
    <form action={action} key={preview ? "saved" : "empty"} className="grid gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="First name" name="first_name" required maxLength={40} defaultValue={value("first_name", preview?.firstName)} />
        <Field label="Second name" name="second_name" required maxLength={40} defaultValue={value("second_name", preview?.secondName)} />
        <Field label="Wedding date (optional)" name="wedding_date" type="date" defaultValue={value("wedding_date", preview?.date)} />
        <Field label="Venue (optional)" name="venue" maxLength={120} defaultValue={value("venue", preview?.venue)} />
      </div>
      <FormError>{state.error}</FormError>
      <SubmitButton>Create our wedding page</SubmitButton>
    </form>
  );
}
