import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { safePath } from "@/lib/safe-path";
import { getUser } from "@/lib/session";
import { SignupForm } from "./signup-form";

export const metadata: Metadata = { title: "Create your account" };

export default async function SignupPage({ searchParams }: PageProps<"/signup">) {
  const next = safePath((await searchParams).next);
  if (await getUser()) redirect(next);

  return (
    <>
      <h1 className="text-3xl">Create your account</h1>
      <p className="text-soft">This account is for the couple. Your guests never need one.</p>
      <SignupForm next={next} />
      <p className="text-[15px]">
        Already have an account?{" "}
        <Link href={`/login?next=${encodeURIComponent(next)}`} className="font-semibold text-wine underline">
          Log in
        </Link>
      </p>
      <p className="text-sm text-soft">
        See{" "}
        <Link href="/privacy" className="font-semibold text-wine underline">
          how we handle your details
        </Link>
        .
      </p>
    </>
  );
}
