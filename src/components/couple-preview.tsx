"use client";

import Image from "next/image";
import { useState, type DragEvent } from "react";
import { updateCouplePreview, useCouplePreview } from "@/lib/couple-preview";
import { shrinkPhoto } from "@/lib/photo";
import { CoupleBanner } from "./couple-banner";
import { CameraIcon } from "./icons";

const SAMPLE_GIFTS = [
  { art: "coffee", name: "Coffee machine" },
  { art: "sofa", name: "Three-seater sofa" },
  { art: "lamp", name: "Arc floor lamp" },
];

const FIELDS = [
  { key: "firstName", label: "First name", type: "text", maxLength: 16 },
  { key: "secondName", label: "Second name", type: "text", maxLength: 16 },
  { key: "date", label: "Wedding date", type: "date", maxLength: undefined },
  { key: "venue", label: "Venue", type: "text", maxLength: 34 },
] as const;

export function CouplePreview() {
  const couple = useCouplePreview();
  const [error, setError] = useState("");
  const [dragging, setDragging] = useState(false);

  async function choosePhoto(file: File | undefined) {
    if (!file) return;
    setError("");
    if (!file.type.startsWith("image/")) {
      setError("That file is not a picture. Choose a JPG or PNG.");
      return;
    }
    try {
      updateCouplePreview({ photo: await shrinkPhoto(file) });
    } catch {
      setError("This picture could not be opened. Try a JPG or PNG.");
    }
  }

  function dropPhoto(event: DragEvent) {
    event.preventDefault();
    setDragging(false);
    void choosePhoto(event.dataTransfer.files[0]);
  }

  return (
    <section
      id="preview"
      className="gutter bg-[linear-gradient(180deg,#fff3ec,#ffe7dd)] py-[clamp(44px,6vw,84px)]"
    >
      <div className="mx-auto grid max-w-[1240px] items-center gap-[clamp(28px,5vw,72px)] lg:grid-cols-[5fr_7fr]">
        <div className="grid min-w-0 gap-5">
          <h2 className="text-[clamp(28px,3.6vw,42px)]">See yourselves on it</h2>
          <p className="text-lg text-soft">
            Add a photo and your names to see your page. Your photo also hangs on the gift tag above.
          </p>

          <div
            onDragOver={(event) => {
              event.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={dropPhoto}
            className={`relative flex items-center gap-4 rounded-2xl border-2 border-dashed p-[18px] focus-within:outline-3 focus-within:outline-offset-3 focus-within:outline-sun ${dragging ? "border-wine bg-[#ffeedd]" : "border-[#c98d80] bg-[#fff8f3] hover:bg-[#ffeedd]"}`}
          >
            <CameraIcon className="size-10 text-wine" />
            <span>
              <strong className="block text-[17px] font-semibold">
                {couple.photo ? "Change your couple photo" : "Choose your couple photo"}
              </strong>
              <span className="text-[15px] text-soft">
                Tap here or drop a picture. It stays in your browser and is not uploaded.
              </span>
            </span>
            <input
              type="file"
              accept="image/*"
              aria-label="Choose your couple photo"
              className="absolute inset-0 size-full cursor-pointer opacity-0"
              onChange={(event) => {
                void choosePhoto(event.target.files?.[0]);
                event.target.value = "";
              }}
            />
          </div>
          <p role="alert" className="text-[15px] font-semibold text-[#a3123b] empty:hidden">
            {error}
          </p>

          <div className="grid grid-cols-2 gap-3.5">
            {FIELDS.map(({ key, label, type, maxLength }) => (
              <label key={key} className="grid min-w-0 gap-1.5 text-[15px] font-semibold">
                {label}
                <input
                  type={type}
                  maxLength={maxLength}
                  value={couple[key]}
                  autoComplete="off"
                  className="field"
                  onChange={(event) => updateCouplePreview({ [key]: event.target.value })}
                />
              </label>
            ))}
          </div>

          {couple.photo && (
            <button
              type="button"
              className="button button-quiet justify-self-start"
              onClick={() => updateCouplePreview({ photo: null })}
            >
              Remove photo
            </button>
          )}
        </div>

        <div className="min-w-0 overflow-hidden rounded-3xl bg-card shadow-lift">
          <CoupleBanner {...couple} />
          <ul className="grid grid-cols-3 gap-2 p-3 sm:gap-3 sm:p-[18px]">
            {SAMPLE_GIFTS.map(({ art, name }) => (
              <li
                key={art}
                className="rounded-[14px] bg-[linear-gradient(180deg,#ffeee4,#ffe3d8)] px-2 pt-2 pb-3 text-center text-[15px] leading-tight font-semibold"
              >
                <Image src={`/art/${art}.webp`} alt="" width={520} height={440} className="w-full" />
                {name}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
