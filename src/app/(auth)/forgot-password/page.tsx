import type { Metadata } from "next";
import Link from "next/link";
import { ResetForm } from "./reset-form";

export const metadata: Metadata = { title: "Reset your password" };

export default function ForgotPasswordPage() {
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
