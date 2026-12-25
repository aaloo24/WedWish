"use client";

import { useSyncExternalStore } from "react";

/**
 * The names and photo a visitor tries out on the landing page.
 * Kept only in their own browser. Nothing is uploaded.
 */
export type CouplePreview = {
  firstName: string;
  secondName: string;
  date: string; // YYYY-MM-DD, or empty
  venue: string;
  photo: string | null; // data URL
};

const STORAGE_KEY = "wedwish.preview";
const SAMPLE: CouplePreview = {
  firstName: "Rahul",
  secondName: "Priya",
  date: "2027-02-14",
  venue: "Jaipur",
  photo: null,
};

let current: CouplePreview | undefined;
const listeners = new Set<() => void>();

function read(): CouplePreview {
  if (current) return current;
  current = SAMPLE;
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");
    if (saved && typeof saved === "object") {
      const text = (key: keyof CouplePreview, fallback: string) => {
        const value = (saved as Record<string, unknown>)[key];
        return typeof value === "string" ? value : fallback;
      };
      const photo = text("photo", "");
      current = {
        firstName: text("firstName", SAMPLE.firstName),
        secondName: text("secondName", SAMPLE.secondName),
        date: text("date", SAMPLE.date),
        venue: text("venue", SAMPLE.venue),
        photo: photo.startsWith("data:image/") ? photo : null,
      };
    }
  } catch {
    // Storage is blocked or damaged: use the sample couple.
  }
  return current;
}

export function updateCouplePreview(change: Partial<CouplePreview>) {
  current = { ...read(), ...change };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(current));
  } catch {
    // Storage is full or blocked: the preview still works until the page closes.
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const useCouplePreview = () => useSyncExternalStore(subscribe, read, () => SAMPLE);

/** What the visitor typed, or null when they have not tried the preview. */
export function getSavedPreview(): CouplePreview | null {
  const saved = read();
  const isSample = (["firstName", "secondName", "date", "venue"] as const).every((key) => saved[key] === SAMPLE[key]);
  return isSample ? null : saved;
}
