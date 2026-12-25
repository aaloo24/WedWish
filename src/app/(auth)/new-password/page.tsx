import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getUser } from "@/lib/session";
import { NewPasswordForm } from "./new-password-form";

export const metadata: Metadata = { title: "Choose a new password" };

export default async function NewPasswordPage() {
  const user = await getUser();
  if (!user) redirect("/forgot-password");
  return (
    <>
      <h1 className="text-3xl">Choose a new password</h1>
      <p className="[overflow-wrap:anywhere] text-soft">For {user.email}</p>
      <NewPasswordForm email={user.email} />
    </>
  );
}
