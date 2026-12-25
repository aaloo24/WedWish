import { rupees } from "@/lib/gifts";

export function ProgressBar({ value, target, label }: { value: number; target: number; label: string }) {
  return (
    <div className="grid gap-1.5">
      <progress
        value={value}
        max={target}
        aria-label={`${rupees(value)} of ${rupees(target)} ${label}`}
        className="group-progress"
      />
      <p className="text-[15px]">
        <strong className="font-semibold">{rupees(value)}</strong> of {rupees(target)} {label}
      </p>
    </div>
  );
}
