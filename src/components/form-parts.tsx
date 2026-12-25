"use client";

import { useId, type ComponentProps } from "react";
import { useFormStatus } from "react-dom";

export function Field({ label, hint, ...input }: { label: string; hint?: string } & ComponentProps<"input">) {
  const hintId = useId();
  return (
    <label className="grid min-w-0 content-start gap-1.5 text-[15px] font-semibold">
      {label}
      <input className="field" aria-describedby={hint ? hintId : undefined} {...input} />
      {hint && (
        <span id={hintId} className="text-sm font-normal text-soft">
          {hint}
        </span>
      )}
    </label>
  );
}

export function SubmitButton({ children, className = "button-main" }: { children: string; className?: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      aria-disabled={pending}
      onClick={(event) => pending && event.preventDefault()}
      className={`button ${className} aria-disabled:opacity-60`}
    >
      {pending ? "Please wait" : children}
    </button>
  );
}

export function FormError({ children }: { children?: string }) {
  return (
    <p role="alert" className="rounded-xl bg-[#ffe1e0] px-4 py-3 text-[15px] font-medium text-[#8f1034] empty:hidden">
      {children}
    </p>
  );
}

export function FormSaved({ children }: { children?: string }) {
  return (
    <p role="status" className="rounded-xl bg-honey px-4 py-3 text-[15px] font-medium empty:hidden">
      {children}
    </p>
  );
}

export function TextArea({ label, hint, ...input }: { label: string; hint?: string } & ComponentProps<"textarea">) {
  const hintId = useId();
  return (
    <label className="grid min-w-0 content-start gap-1.5 text-[15px] font-semibold">
      {label}
      <textarea rows={4} className="field resize-y" aria-describedby={hint ? hintId : undefined} {...input} />
      {hint && (
        <span id={hintId} className="text-sm font-normal text-soft">
          {hint}
        </span>
      )}
    </label>
  );
}

export function Select({
  label,
  options,
  defaultValue,
  ...input
}: { label: string; options: Record<string, string> } & ComponentProps<"select">) {
  return (
    <label className="grid min-w-0 content-start gap-1.5 text-[15px] font-semibold">
      {label}
      {/* The key makes React keep the chosen option after a failed save. */}
      <select key={String(defaultValue)} defaultValue={defaultValue} className="field" {...input}>
        {Object.entries(options).map(([value, text]) => (
          <option key={value} value={value}>
            {text}
          </option>
        ))}
      </select>
    </label>
  );
}
