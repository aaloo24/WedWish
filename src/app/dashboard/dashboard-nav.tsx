"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { CloseIcon } from "@/components/icons";
import type { Latest } from "./notifications/load";

const LINKS = [
  { href: "/dashboard", label: "Overview" },
  { href: "/dashboard/wedding", label: "Wedding page" },
  { href: "/dashboard/gifts", label: "Gifts" },
  { href: "/dashboard/ideas", label: "Gift ideas" },
  { href: "/dashboard/reservations", label: "Reservations" },
  { href: "/dashboard/money", label: "Group and cash" },
  { href: "/dashboard/guests", label: "Guests" },
  { href: "/dashboard/notifications", label: "Notifications" },
];
/** The page where the couple can act on a notification. */
function pageFor(kind: string) {
  if (kind === "upi_changed") return "/dashboard/wedding#upi";
  return kind.startsWith("group") || kind === "money_claimed" ? "/dashboard/money" : "/dashboard/reservations";
}
const CHECK_EVERY = 30_000;
/** A forgotten open tab stops asking, because every question uses up free hosting. */
const REST_AFTER = 10 * 60_000;

export function DashboardNav({ initial }: { initial: Latest }) {
  const path = usePathname();
  const router = useRouter();
  const [popups, setPopups] = useState<Latest["notices"]>([]);
  const known = useRef(new Set(initial.notices.map(({ id }) => id)));

  // On a phone the tabs scroll sideways, so bring the current one into view.
  const tabs = useRef<HTMLElement>(null);
  useEffect(() => {
    const here = tabs.current?.querySelector<HTMLElement>("[aria-current]");
    if (here && tabs.current) tabs.current.scrollLeft = here.offsetLeft - 24;
  }, [path]);

  // Look for new notifications while this tab is on screen, and again as soon as it returns.
  useEffect(() => {
    let checking = false;
    let lastUsed = Date.now();
    async function check() {
      if (checking || document.hidden || Date.now() - lastUsed > REST_AFTER) return;
      checking = true;
      try {
        const response = await fetch("/dashboard/notifications/latest", { cache: "no-store" });
        if (!response.ok) return;
        const latest: Latest = await response.json();
        const fresh = latest.notices.filter(({ id }) => !known.current.has(id));
        if (fresh.length === 0) return;
        for (const { id } of fresh) known.current.add(id);
        setPopups((shown) => [...fresh, ...shown].slice(0, 3));
        router.refresh(); // brings the counts and lists on the page up to date
      } catch {
        // Offline for a moment: try again next time.
      } finally {
        checking = false;
      }
    }
    function used() {
      const rested = Date.now() - lastUsed > REST_AFTER;
      lastUsed = Date.now();
      if (rested) check();
    }
    function returned() {
      used();
      check();
    }
    const timer = setInterval(check, CHECK_EVERY);
    document.addEventListener("visibilitychange", returned);
    window.addEventListener("pointermove", used, { passive: true });
    window.addEventListener("keydown", used);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", returned);
      window.removeEventListener("pointermove", used);
      window.removeEventListener("keydown", used);
    };
  }, [router]);

  return (
    <>
      <nav ref={tabs} aria-label="Dashboard" className="relative -mx-1 flex gap-1 overflow-x-auto px-1 py-1">
        {LINKS.map(({ href, label }) => {
          const here = href === "/dashboard" ? path === href : path.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={here ? "page" : undefined}
              className="flex min-h-11 shrink-0 items-center gap-2 rounded-xl px-4 font-medium hover:bg-[#ffe6db] aria-[current]:bg-pink aria-[current]:font-semibold aria-[current]:text-plum"
            >
              {label}
              {href === "/dashboard/notifications" && initial.unread > 0 && (
                <span className="rounded-full bg-wine px-2 py-0.5 text-[13px] font-semibold text-white">
                  {initial.unread > 99 ? "99+" : initial.unread}
                  <span className="sr-only"> new</span>
                </span>
              )}
            </Link>
          );
        })}
      </nav>
      <div role="status" className="fixed inset-x-4 bottom-4 z-30 grid gap-3 sm:left-auto sm:w-[380px]">
        {popups.map(({ id, kind, message }) => (
          <div key={id} className="popup flex items-start gap-3 rounded-2xl border border-sun bg-card p-4 shadow-lift">
            <p className="min-w-0 flex-1 font-medium [overflow-wrap:anywhere]">
              {message}{" "}
              <Link
                href={pageFor(kind)}
                onClick={() => setPopups((shown) => shown.filter((notice) => notice.id !== id))}
                className="font-semibold text-wine underline"
              >
                See it
              </Link>
            </p>
            <button
              type="button"
              aria-label="Close this notification"
              onClick={() => setPopups((shown) => shown.filter((notice) => notice.id !== id))}
              className="-m-2 grid size-11 shrink-0 cursor-pointer place-items-center"
            >
              <CloseIcon />
            </button>
          </div>
        ))}
      </div>
    </>
  );
}
