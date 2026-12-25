"use client";

import Link from "next/link";
import { useState } from "react";
import { CloseIcon, Logo, MenuIcon } from "./icons";

const LINKS = [
  { href: "/#how", label: "How it works" },
  { href: "/#preview", label: "Try your photo" },
  { href: "/#pricing", label: "Pricing" },
];

export function SiteHeader() {
  const [open, setOpen] = useState(false);

  return (
    <header
      className="gutter sticky top-0 z-20 border-b border-line bg-[#fff4ed]/95"
      onKeyDown={(event) => event.key === "Escape" && setOpen(false)}
    >
      <div className="mx-auto flex min-h-[72px] max-w-[1240px] items-center justify-between">
        <Link href="/" aria-label="WedWish home" onClick={() => setOpen(false)}>
          <Logo />
        </Link>
        <button
          type="button"
          className="grid size-[46px] cursor-pointer place-items-center rounded-xl bg-pink md:hidden"
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
          aria-controls="site-menu"
          onClick={() => setOpen(!open)}
        >
          {open ? <CloseIcon /> : <MenuIcon />}
        </button>
        <nav
          id="site-menu"
          aria-label="Main"
          className={`${open ? "grid" : "hidden"} absolute inset-x-0 top-full bg-[#fff4ed] px-4 pt-3 pb-5 shadow-soft md:static md:flex md:gap-1 md:bg-transparent md:p-0 md:shadow-none`}
        >
          {LINKS.map(({ href, label }) => (
            <Link
              key={href}
              href={href}
              onClick={() => setOpen(false)}
              className="flex min-h-11 items-center rounded-xl px-4 font-medium hover:bg-[#ffe6db]"
            >
              {label}
            </Link>
          ))}
          <Link
            href="/login"
            className="flex min-h-11 items-center rounded-xl px-4 font-medium hover:bg-[#ffe6db]"
          >
            Log in
          </Link>
          <Link href="/signup" className="button button-main mt-2 md:mt-0 md:ml-2">
            Create your page
          </Link>
        </nav>
      </div>
    </header>
  );
}
