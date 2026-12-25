import type { Metadata } from "next";
import { safePath } from "@/lib/safe-path";
import { ConfirmForm } from "./confirm-form";

export const metadata: Metadata = { title: "Confirm", referrer: "no-referrer", robots: { index: false } };

export default async function ConfirmPage({ searchParams }: PageProps<"/auth/confirm">) {
  const { token_hash, type, next } = await searchParams;
  const kind = type === "recovery" ? "recovery" : "signup";
  return (
    <>
      <h1 className="text-3xl">{kind === "recovery" ? "Reset your password" : "One last step"}</h1>
      <p className="text-soft">
        {kind === "recovery"
          ? "Press the button to choose a new password."
          : "Press the button to confirm your email and open your account."}
      </p>
      <ConfirmForm tokenHash={typeof token_hash === "string" ? token_hash : ""} type={kind} next={safePath(next)} />
    </>
  );
}
