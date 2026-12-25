"use client";

import { useEffect, useRef, useState } from "react";
import { shrinkForUpload } from "@/lib/photo";
import { CameraIcon } from "./icons";

type PhotoInputProps = {
  label: string;
  longestSide: number;
  current: string | null;
  onChange: (photo: Blob | null) => void;
};

/** Lets someone pick a picture, shrinks it in the browser, and shows it before it is saved. */
export function PhotoInput({ label, longestSide, current, onChange }: PhotoInputProps) {
  const [chosen, setChosen] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const latest = useRef(0);
  useEffect(() => () => (chosen ? URL.revokeObjectURL(chosen) : undefined), [chosen]);

  async function choose(file: File | undefined) {
    if (!file) return;
    const turn = ++latest.current;
    setError("");
    setBusy(true);
    try {
      if (!file.type.startsWith("image/")) throw new Error("not a picture");
      const photo = await shrinkForUpload(file, longestSide);
      if (turn !== latest.current) return; // a newer choice replaced this one
      setChosen(URL.createObjectURL(photo));
      onChange(photo);
    } catch {
      if (turn === latest.current) setError("This picture could not be opened. Try a JPG or PNG.");
    } finally {
      if (turn === latest.current) setBusy(false);
    }
  }

  const shown = chosen ?? current;
  return (
    <div className="grid gap-2">
      <div className="relative flex items-center gap-4 rounded-2xl border-2 border-dashed border-[#c98d80] bg-[#fff8f3] p-4 focus-within:outline-3 focus-within:outline-offset-3 focus-within:outline-sun hover:bg-[#ffeedd]">
        <span className="grid size-24 shrink-0 place-items-center overflow-hidden rounded-xl bg-[#ffe3d8]">
          {shown ? (
            // eslint-disable-next-line @next/next/no-img-element -- already the right size
            <img src={shown} alt="" className="size-full object-cover" />
          ) : (
            <CameraIcon className="size-9 text-wine" />
          )}
        </span>
        <span>
          <strong className="block font-semibold">{label}</strong>
          <span className="text-[15px] text-soft">{busy ? "Preparing your picture" : "Tap to choose a JPG or PNG."}</span>
        </span>
        <input
          type="file"
          accept="image/*"
          aria-label={label}
          className="absolute inset-0 size-full cursor-pointer opacity-0"
          onChange={(event) => {
            void choose(event.target.files?.[0]);
            event.target.value = "";
          }}
        />
      </div>
      <p role="alert" className="text-[15px] font-semibold text-[#a3123b] empty:hidden">
        {error}
      </p>
    </div>
  );
}
