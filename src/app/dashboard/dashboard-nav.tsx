"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/dashboard", label: "Overview" },
  { href: "/dashboard/wedding", label: "Wedding page" },
  { href: "/dashboard/gifts", label: "Gifts" },
];

export function DashboardNav() {
  const path = usePathname();
  return (
    <nav aria-label="Dashboard" className="-mx-1 flex gap-1 overflow-x-auto px-1 py-1">
      {LINKS.map(({ href, label }) => {
        const here = href === "/dashboard" ? path === href : path.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={here ? "page" : undefined}
            className="flex min-h-11 shrink-0 items-center rounded-xl px-4 font-medium hover:bg-[#ffe6db] aria-[current]:bg-pink aria-[current]:font-semibold aria-[current]:text-plum"
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
