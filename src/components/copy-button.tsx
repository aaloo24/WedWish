"use client";

import { useState } from "react";

export function CopyButton({ text, label = "Copy link", look = "button-main" }: { text: string; label?: string; look?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className={`button ${look}`}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setCopied(true);
          setTimeout(() => setCopied(false), 2500);
        } catch {
          // The link stays visible next to this button, so it can be copied by hand.
        }
      }}
    >
      <span aria-live="polite">{copied ? "Copied" : label}</span>
    </button>
  );
}
