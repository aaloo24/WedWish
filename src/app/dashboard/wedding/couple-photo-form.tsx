"use client";

import { useActionState, useState } from "react";
import { FormError, SubmitButton } from "@/components/form-parts";
import { PhotoInput } from "@/components/photo-input";
import { saveCouplePhoto, type SaveState } from "../actions";

export function CouplePhotoForm({ current }: { current: string | null }) {
  const [state, action] = useActionState<SaveState, FormData>(saveCouplePhoto, {});
  const [photo, setPhoto] = useState<Blob | null>(null);

  return (
    <div className="grid gap-4">
      <form
        action={(form) => {
          if (photo) form.set("photo", photo, "photo.jpg");
          action(form);
        }}
        className="grid gap-4"
      >
        <PhotoInput
          label={current ? "Change your photo" : "Add your photo"}
          longestSide={1400}
          current={current}
          onChange={setPhoto}
        />
        <FormError>{state.error}</FormError>
        {photo && <SubmitButton>Save photo</SubmitButton>}
      </form>
      {current && !photo && (
        <form action={action}>
          <input type="hidden" name="remove" value="yes" />
          <SubmitButton className="button-quiet">Remove photo</SubmitButton>
        </form>
      )}
    </div>
  );
}
