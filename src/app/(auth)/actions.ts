"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { EmailError } from "@/lib/email/send";
import { confirmLink, deliverLink } from "@/lib/deliver-link";
import { tooManyTries } from "@/lib/rate-limit";
import { safePath } from "@/lib/safe-path";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export type AuthState = {
  error?: string;
  email?: string;
  /** Set when the next step is to open a link. */
  sent?: { shownLink?: string };
};

const TOO_MANY = "Too many tries. Please wait an hour, then try again.";
const GENERAL = "Something went wrong on our side. Please try again.";

const emailRule = z.string().trim().toLowerCase().pipe(z.email("Enter a full email address, like priya@example.com."));
// 72 is the most that bcrypt, the password scrambler Supabase uses, can read.
const passwordRule = z
  .string()
  .min(8, "Use at least 8 characters for the password.")
  .refine((value) => new TextEncoder().encode(value).length <= 72, "Use a shorter password, up to 72 characters.");

const text = (form: FormData, name: string) => {
  const value = form.get(name);
  return typeof value === "string" ? value : "";
};
const firstError = (error: z.ZodError) => error.issues[0]?.message ?? GENERAL;

export async function signUp(_: AuthState, form: FormData): Promise<AuthState> {
  const typed = text(form, "email");
  const input = z
    .object({ email: emailRule, password: passwordRule })
    .safeParse({ email: typed, password: text(form, "password") });
  if (!input.success) return { error: firstError(input.error), email: typed };
  const { email, password } = input.data;

  try {
    if (await tooManyTries("signup", email)) return { error: TOO_MANY, email };
    const { data, error } = await createAdminClient().auth.admin.generateLink({ type: "signup", email, password });
    if (error) {
      if (error.code === "email_exists" || error.code === "user_already_exists") {
        return { error: "This email already has an account. Log in, or reset your password.", email };
      }
      if (error.code === "weak_password") return { error: "Choose a stronger password.", email };
      throw error;
    }
    const link = confirmLink(data.properties.hashed_token, "signup", safePath(form.get("next")));
    return {
      email,
      sent: await deliverLink(link, {
        to: email,
        subject: "Confirm your WedWish account",
        title: "Welcome to WedWish",
        text: "Press the button to confirm your email and start your wedding page.",
        button: "Confirm my email",
      }),
    };
  } catch (error) {
    if (error instanceof EmailError) return { error: error.message, email };
    console.error("Sign up failed", error);
    return { error: GENERAL, email };
  }
}

export async function logIn(_: AuthState, form: FormData): Promise<AuthState> {
  const typed = text(form, "email");
  const email = emailRule.safeParse(typed);
  const password = text(form, "password");
  if (!email.success) return { error: firstError(email.error), email: typed };
  if (!password) return { error: "Enter your password.", email: typed };

  try {
    if (await tooManyTries("login", email.data)) return { error: TOO_MANY, email: typed };
    const supabase = await createClient();
    const { error } = await supabase.auth.signInWithPassword({ email: email.data, password });
    if (error) {
      if (error.code === "email_not_confirmed") {
        return { error: "Your email is not confirmed yet. Sign up again to get a new link.", email: typed };
      }
      if (error.code === "invalid_credentials") {
        return { error: "The email or password is not right. Please check both.", email: typed };
      }
      if (error.status === 429) return { error: TOO_MANY, email: typed };
      throw error;
    }
  } catch (error) {
    console.error("Log in failed", error);
    return { error: GENERAL, email: typed };
  }
  redirect(safePath(form.get("next")));
}

export async function sendResetLink(_: AuthState, form: FormData): Promise<AuthState> {
  const typed = text(form, "email");
  const email = emailRule.safeParse(typed);
  if (!email.success) return { error: firstError(email.error), email: typed };

  try {
    if (await tooManyTries("reset", email.data)) return { error: TOO_MANY, email: typed };
    const { data, error } = await createAdminClient().auth.admin.generateLink({ type: "recovery", email: email.data });
    // Same answer whether or not the account exists, so nobody can use this to look people up.
    if (error?.code === "user_not_found") return { email: email.data, sent: {} };
    if (error) throw error;
    const link = confirmLink(data.properties.hashed_token, "recovery", "/new-password");
    return {
      email: email.data,
      sent: await deliverLink(link, {
        to: email.data,
        subject: "Choose a new WedWish password",
        title: "Choose a new password",
        text: "Press the button to choose a new password for your WedWish account.",
        button: "Choose a new password",
      }),
    };
  } catch (error) {
    if (error instanceof EmailError) return { error: error.message, email: typed };
    console.error("Password reset failed", error);
    return { error: GENERAL, email: typed };
  }
}

/** Runs only when the person presses the button, because email scanners open links by themselves. */
export async function confirmEmail(_: AuthState, form: FormData): Promise<AuthState> {
  const input = z
    .object({ token_hash: z.string().min(1).max(200), type: z.enum(["signup", "recovery"]) })
    .safeParse({ token_hash: form.get("token_hash"), type: form.get("type") });
  if (!input.success) return { error: "This link is not complete. Please ask for a new one." };

  try {
    const supabase = await createClient();
    const { error } = await supabase.auth.verifyOtp(input.data);
    if (error) return { error: "This link has expired or was already used. Please ask for a new one." };
  } catch (error) {
    console.error("Confirm failed", error);
    return { error: GENERAL };
  }
  redirect(input.data.type === "recovery" ? "/new-password" : safePath(form.get("next")));
}

export async function setNewPassword(_: AuthState, form: FormData): Promise<AuthState> {
  const password = passwordRule.safeParse(text(form, "password"));
  if (!password.success) return { error: firstError(password.error) };

  try {
    const supabase = await createClient();
    const { error } = await supabase.auth.updateUser({ password: password.data });
    if (error) {
      if (error.code === "same_password") return { error: "Choose a password you have not used here before." };
      if (error.code === "weak_password") return { error: "Choose a stronger password." };
      if (error.name === "AuthSessionMissingError") return { error: "Your reset link has expired. Please ask for a new one." };
      throw error;
    }
    await supabase.auth.signOut({ scope: "others" }); // log out any other device
  } catch (error) {
    console.error("New password failed", error);
    return { error: GENERAL };
  }
  redirect("/dashboard");
}

export async function logOut() {
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" });
  redirect("/");
}
