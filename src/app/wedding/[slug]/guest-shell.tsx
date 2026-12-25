import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";

type GuestShellProps = { slug: string; names: string; children: ReactNode };

/** The frame around the smaller guest pages. */
export function GuestShell({ slug, names, children }: GuestShellProps) {
  return (
    <div className="gutter relative min-h-dvh overflow-clip bg-[radial-gradient(60%_40%_at_50%_0,#ffedc4,rgb(255_237_196/0)),linear-gradient(160deg,#ffd9d9,#ffe5d2)]">
      <Image
        src="/art/flora.webp"
        alt=""
        width={900}
        height={820}
        className="absolute -top-24 -right-28 w-[clamp(200px,30vw,400px)] rotate-[40deg]"
      />
      <header className="relative mx-auto max-w-[760px] py-5">
        <Link href={`/wedding/${slug}`} className="inline-flex min-h-11 items-center font-semibold text-wine underline">
          Back to the wishlist
        </Link>
        <p className="font-script text-[clamp(34px,6vw,52px)] leading-tight [overflow-wrap:anywhere] text-[#7a1a3d]">{names}</p>
      </header>
      <main className="relative mx-auto grid max-w-[760px] gap-5 pt-2 pb-16">{children}</main>
    </div>
  );
}
