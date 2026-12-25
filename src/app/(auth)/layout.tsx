import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "@/components/icons";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="gutter relative grid min-h-dvh grid-rows-[auto_1fr] overflow-clip bg-[radial-gradient(60%_50%_at_50%_0,#ffedc4,rgb(255_237_196/0)),linear-gradient(160deg,#ffd9d9,#ffe5d2)]">
      <Image
        src="/art/flora.webp"
        alt=""
        width={900}
        height={820}
        className="absolute -top-24 -right-24 w-[clamp(220px,34vw,460px)] rotate-[40deg]"
      />
      <Image
        src="/art/flora.webp"
        alt=""
        width={900}
        height={820}
        className="absolute -bottom-28 -left-24 w-[clamp(220px,34vw,460px)]"
      />
      <header className="relative py-5">
        <Link href="/" aria-label="WedWish home" className="inline-block">
          <Logo />
        </Link>
      </header>
      <main className="relative grid place-items-center pt-2 pb-16">
        <div className="grid w-full max-w-[440px] gap-5 rounded-3xl bg-card p-6 shadow-lift sm:p-8">{children}</div>
      </main>
    </div>
  );
}
