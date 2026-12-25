"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { useCouplePreview } from "@/lib/couple-preview";
import type { GiftScene as Scene } from "./scene";

export function GiftScene() {
  const holder = useRef<HTMLSpanElement>(null);
  const scene = useRef<Scene | null>(null);
  const { photo } = useCouplePreview();
  const [status, setStatus] = useState<"loading" | "live" | "picture">("loading");

  useEffect(() => {
    let cancelled = false;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    // three.js is large, so it loads after the page text is already visible.
    import("./scene")
      .then(({ createGiftScene }) => {
        if (cancelled || !holder.current) return;
        scene.current = createGiftScene(holder.current, { still: reducedMotion });
        setStatus("live");
      })
      .catch(() => {
        if (!cancelled) setStatus("picture");
      });

    return () => {
      cancelled = true;
      scene.current?.dispose();
      scene.current = null;
    };
  }, []);

  useEffect(() => {
    if (status === "live") scene.current?.setPhoto(photo);
  }, [photo, status]);

  return (
    <button
      type="button"
      onClick={() => scene.current?.open()}
      aria-label="Open the gift box"
      className="relative block h-[min(112vw,560px)] w-full touch-pan-y cursor-pointer lg:h-[660px]"
    >
      <span ref={holder} className="absolute inset-0 block" />
      {status === "picture" && (
        <Image src="/art/hero.webp" alt="" fill sizes="(min-width: 1024px) 55vw, 100vw" className="object-contain" />
      )}
    </button>
  );
}
