import { rupees } from "@/lib/gifts";

export type Numbers = {
  gifts: number;
  available: number;
  reserved: number;
  purchased: number;
  received: number;
  active_groups: number;
  money: number;
  to_confirm: number;
  guests: number;
};

// These colours were checked for people with colour blindness, and every one also has its label and number.
const PARTS = [
  { key: "reserved", label: "Reserved", color: "#c77a12" },
  { key: "purchased", label: "Bought", color: "#e0587f" },
  { key: "received", label: "Received", color: "#a02860" },
  { key: "available", label: "Available", color: "#f3d5c8" },
] as const;
const RADIUS = 52;
const AROUND = 2 * Math.PI * RADIUS;

export function NumbersCard({ numbers, guestLimit }: { numbers: Numbers; guestLimit: number }) {
  const total = PARTS.reduce((sum, { key }) => sum + numbers[key], 0);
  const secured = total === 0 ? 0 : Math.round(((total - numbers.available) / total) * 100);
  const shown = PARTS.filter(({ key }) => numbers[key] > 0);
  const gap = shown.length > 1 ? 3 : 0;
  const arcs = shown.map(({ key, color }, index) => {
    const before = shown.slice(0, index).reduce((sum, part) => sum + numbers[part.key], 0);
    return { key, color, length: (numbers[key] / total) * AROUND - gap, start: (before / total) * AROUND };
  });
  const facts = [
    { label: "Money received", value: rupees(numbers.money) },
    { label: "Guests who responded", value: `${numbers.guests}`, note: `of up to ${guestLimit.toLocaleString("en-IN")}` },
    { label: "Group gifts in progress", value: `${numbers.active_groups}` },
  ];

  return (
    <section className="grid gap-7 rounded-3xl bg-card p-6 shadow-soft sm:p-8 lg:grid-cols-[auto_1fr] lg:items-center lg:gap-12">
      <div className="flex flex-wrap items-center gap-6 sm:gap-8">
        <div className="relative size-[172px]">
          <svg viewBox="0 0 128 128" className="size-full -rotate-90" role="img" aria-label={`${secured}% of your gifts are secured`}>
            <circle cx="64" cy="64" r={RADIUS} fill="none" stroke={total === 0 ? "#f3d5c8" : "none"} strokeWidth="14" />
            {arcs.map(({ key, color, length, start }) => (
              <circle
                key={key}
                cx="64"
                cy="64"
                r={RADIUS}
                fill="none"
                stroke={color}
                strokeWidth="14"
                strokeDasharray={`${length} ${AROUND - length}`}
                strokeDashoffset={-start}
              />
            ))}
          </svg>
          <p aria-hidden="true" className="absolute inset-0 grid place-content-center text-center text-sm text-soft">
            <strong className="text-[32px] leading-none font-semibold text-ink">{secured}%</strong>
            secured
          </p>
        </div>
        <dl className="grid min-w-40 gap-2">
          {PARTS.map(({ key, label, color }) => (
            <div key={key} className="flex items-center gap-3">
              <span aria-hidden="true" className="size-3.5 rounded-full" style={{ background: color }} />
              <dt className="flex-1">{label}</dt>
              <dd className="font-semibold tabular-nums">{numbers[key]}</dd>
            </div>
          ))}
        </dl>
      </div>
      <dl className="grid gap-5 border-t border-line pt-6 sm:grid-cols-3 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-12">
        {facts.map(({ label, value, note }) => (
          <div key={label} className="flex flex-col-reverse justify-end">
            <dt className="text-[15px] text-soft">
              {label} {note}
            </dt>
            <dd className="text-[30px] leading-tight font-semibold [overflow-wrap:anywhere]">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
