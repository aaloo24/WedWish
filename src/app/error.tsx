"use client";

import { useEffect } from "react";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => console.error(error), [error]);
  return (
    <main className="gutter grid min-h-dvh place-items-center">
      <div className="grid max-w-md justify-items-center gap-4 text-center">
        <h1 className="text-3xl">This page did not load</h1>
        <p className="text-soft">Nothing you saved was lost. Please try again in a moment.</p>
        <button type="button" onClick={reset} className="button button-main">
          Try again
        </button>
      </div>
    </main>
  );
}
