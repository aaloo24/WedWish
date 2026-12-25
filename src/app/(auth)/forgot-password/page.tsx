import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { ResetForm } from "./reset-form";

export const metadata: Metadata = { title: "Reset your password" };

export default async function ForgotPasswordPage() {
  await connection(); // made fresh for each visit, so it can carry that visit's security number
  return (
    <>
      <h1 className="text-3xl">Reset your password</h1>
      <p className="text-soft">Enter the email you signed up with, and we will give you a link.</p>
      <ResetForm />
      <Link href="/login" className="text-[15px] font-semibold text-wine underline">
        Back to log in
      </Link>
    </>
  );
}
