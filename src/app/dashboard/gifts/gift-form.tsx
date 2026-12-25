"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { Field, FormError, Select, SubmitButton, TextArea } from "@/components/form-parts";
import { PhotoInput } from "@/components/photo-input";
import { CATEGORIES, PRIORITIES, type Gift } from "@/lib/gifts";
import { saveGift, type GiftFormState } from "./actions";

const KINDS = { single: "One guest gives it", group: "Guests give it together" };
const CATEGORY_OPTIONS = Object.fromEntries(CATEGORIES.map((name) => [name, name]));

export function GiftForm({ gift, image }: { gift?: Gift; image?: string | null }) {
  const [state, action] = useActionState<GiftFormState, FormData>(saveGift.bind(null, gift?.id ?? null), {});
  const [photo, setPhoto] = useState<Blob | null>(null);
  const value = (name: keyof Gift, fallback = "") => state.values?.[name] ?? String(gift?.[name] ?? fallback);

  return (
    <form
      action={(form) => {
        if (photo) form.set("image", photo, "gift.jpg");
        action(form);
      }}
      className="grid gap-4"
    >
      <PhotoInput
        label={image ? "Change the picture" : "Add a picture (optional)"}
        longestSide={900}
        current={image ?? null}
        onChange={setPhoto}
      />
      <Field label="Gift name" name="title" required maxLength={120} defaultValue={value("title")} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Price in rupees" name="price" required inputMode="numeric" maxLength={14} defaultValue={value("price")} />
        {gift ? (
          <div className="grid content-start gap-1.5 text-[15px] font-semibold">
            How guests give it
            <span className="py-3 text-base font-normal">{gift.kind === "group" ? KINDS.group : KINDS.single}</span>
          </div>
        ) : (
          <Select label="How guests give it" name="kind" options={KINDS} defaultValue={value("kind", "single")} />
        )}
        <Select label="Category" name="category" options={CATEGORY_OPTIONS} defaultValue={value("category", "Kitchen")} />
        <Select label="How much you want it" name="priority" options={PRIORITIES} defaultValue={value("priority", "preferred")} />
      </div>
      <Field
        label="Shop link (optional)"
        name="product_url"
        inputMode="url"
        maxLength={2000}
        defaultValue={value("product_url")}
        hint="From Amazon, Flipkart or any other shop."
      />
      <TextArea
        label="Note for guests (optional)"
        name="description"
        rows={3}
        maxLength={1000}
        defaultValue={value("description")}
        hint="A colour or size you would like, for example."
      />
      <FormError>{state.error}</FormError>
      <div className="flex flex-wrap gap-3">
        <SubmitButton>{gift ? "Save changes" : "Add to wishlist"}</SubmitButton>
        <Link href="/dashboard/gifts" className="button button-quiet">
          Cancel
        </Link>
      </div>
    </form>
  );
}
