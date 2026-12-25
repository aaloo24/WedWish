import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { safePath } from "@/lib/safe-path";
import { getUser } from "@/lib/session";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Log in" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const next = safePath((await searchParams).next);
  if (await getUser()) redirect(next);

  return (
    <>
      <h1 className="text-3xl">Welcome back</h1>
      <LoginForm next={next} />
      <p className="flex flex-wrap justify-between gap-x-6 gap-y-2 text-[15px]">
        <Link href="/forgot-password" className="font-semibold text-wine underline">
          Forgot your password?
        </Link>
        <Link href={`/signup?next=${encodeURIComponent(next)}`} className="font-semibold text-wine underline">
          Create an account
        </Link>
      </p>
    </>
  );
}
