import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { logOut } from "@/app/(auth)/actions";
import { SubmitButton } from "@/components/form-parts";
import { Logo } from "@/components/icons";
import { getMyWedding } from "@/lib/session";
import { DashboardNav } from "./dashboard-nav";
import { loadLatest } from "./notifications/load";

export const metadata: Metadata = { title: "Your wedding", robots: { index: false } };

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  const wedding = await getMyWedding();
  const latest = wedding ? await loadLatest() : null;
  return (
    <>
      <header className="gutter border-b border-line bg-[#fff4ed]">
        <div className="mx-auto flex min-h-[72px] max-w-[1240px] items-center justify-between gap-4">
          <Link href="/dashboard" aria-label="WedWish dashboard">
            <Logo />
          </Link>
          <form action={logOut}>
            <SubmitButton className="button-quiet">Log out</SubmitButton>
          </form>
        </div>
        {latest && (
          <div className="mx-auto max-w-[1240px] pb-2">
            <DashboardNav initial={latest} />
          </div>
        )}
      </header>
      <main className="gutter pt-9 pb-20">
        <div className="mx-auto max-w-[1240px]">{children}</div>
      </main>
    </>
  );
}
