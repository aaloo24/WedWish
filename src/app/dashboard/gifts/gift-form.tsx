"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { Field, FormError, Select, SubmitButton, TextArea } from "@/components/form-parts";
import { PhotoInput } from "@/components/photo-input";
import { CATEGORIES, PRIORITIES, type Gift } from "@/lib/gifts";
import { saveGift, type GiftFormState } from "./actions";

const KINDS = { single: "One guest gives it", group: "Guests give it together", cash: "Cash gift by UPI" };
const CATEGORY_OPTIONS = Object.fromEntries(CATEGORIES.map((name) => [name, name]));

export function GiftForm({ gift, image }: { gift?: Gift; image?: string | null }) {
  const [state, action] = useActionState<GiftFormState, FormData>(saveGift.bind(null, gift?.id ?? null), {});
  const [photo, setPhoto] = useState<Blob | null>(null);
  const [kind, setKind] = useState<Gift["kind"]>(gift?.kind ?? "single");
  const isCash = kind === "cash";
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
      <Field label="Gift name" name="title" required maxLength={120} defaultValue={value("title")} placeholder={isCash ? "Honeymoon fund" : undefined} />
      <div className="grid gap-4 sm:grid-cols-2">
        {gift ? (
          <div className="grid content-start gap-1.5 text-[15px] font-semibold">
            How guests give it
            <span className="py-3 text-base font-normal">{KINDS[gift.kind]}</span>
          </div>
        ) : (
          <Select
            label="How guests give it"
            name="kind"
            options={KINDS}
            defaultValue={value("kind", "single")}
            onChange={(event) => setKind(event.target.value as Gift["kind"])}
          />
        )}
        {!isCash && (
          <Field label="Price in rupees" name="price" required inputMode="numeric" maxLength={14} defaultValue={value("price")} />
        )}
        {!isCash && (
          <>
            <Select label="Category" name="category" options={CATEGORY_OPTIONS} defaultValue={value("category", "Kitchen")} />
            <Select label="How much you want it" name="priority" options={PRIORITIES} defaultValue={value("priority", "preferred")} />
          </>
        )}
      </div>
      {isCash ? (
        <p className="rounded-xl bg-honey px-4 py-3 text-[15px]">
          Guests choose any amount and pay your UPI ID directly. Guests see this gift once your UPI ID is saved on the Wedding
          page tab.
        </p>
      ) : (
        <Field
          label="Shop link (optional)"
          name="product_url"
          inputMode="url"
          maxLength={2000}
          defaultValue={value("product_url")}
          hint="From Amazon, Flipkart or any other shop."
        />
      )}
      <TextArea
        label="Note for guests (optional)"
        name="description"
        rows={3}
        maxLength={1000}
        defaultValue={value("description")}
        hint={isCash ? "Tell guests what the money is for." : "A colour or size you would like, for example."}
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
