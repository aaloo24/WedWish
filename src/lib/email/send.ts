import { createTransport } from "nodemailer";
import { CONTACT_EMAIL } from "@/lib/site";
import { createAdminClient } from "@/lib/supabase/admin";
import { writeEmail, type EmailContent } from "./template";

/** Its message is written for the person on the page. */
export class EmailError extends Error {}

export function emailSettings() {
  const read = (name: string) => (process.env[name] ?? "").trim();
  const settings = {
    host: read("SMTP_HOST"),
    port: Number(read("SMTP_PORT") || 587),
    user: read("SMTP_USER"),
    // Google shows app passwords in groups of four, and people paste the spaces too.
    pass: read("SMTP_PASSWORD").replace(/\s+/g, ""),
    from: read("EMAIL_FROM") || read("SMTP_USER"),
  };
  return settings.host && settings.user && settings.pass ? settings : null;
}

/** Counts an email against today's limit. False when the limit is reached. */
async function countEmail(share: number) {
  const admin = createAdminClient();
  const limit = await admin.from("settings").select("emails_per_day").single<{ emails_per_day: number }>();
  if (limit.error) throw limit.error;
  const { data, error } = await admin.rpc("check_rate_limit", {
    p_key: "emails",
    p_max: Math.floor(limit.data.emails_per_day * share),
    p_seconds: 86_400,
  });
  if (error) throw error;
  return data === true;
}

type Email = EmailContent & {
  to: string;
  subject: string;
  /** Shown as the sender's name. */
  from?: string;
  /** Updates may use only part of the daily limit, so private links can always be sent. */
  share?: number;
};

export async function sendEmail({ to, subject, from = "WedWish", share = 1, ...content }: Email) {
  const settings = emailSettings();
  if (!settings) throw new Error("Email settings are missing: SMTP_HOST, SMTP_USER and SMTP_PASSWORD.");
  if (!(await countEmail(share))) throw new EmailError("We cannot send more emails today. Please try again tomorrow.");

  const { host, port, user, pass, from: address } = settings;
  const mailer = createTransport({
    host,
    port,
    secure: port === 465,
    requireTLS: host !== "localhost", // never send the password over an open connection
    auth: { user, pass },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 15_000,
    disableFileAccess: true,
    disableUrlAccess: true,
  });
  try {
    await mailer.sendMail({
      from: { name: from, address },
      to: { name: "", address: to },
      replyTo: CONTACT_EMAIL,
      subject,
      ...writeEmail(content),
    });
  } catch (error) {
    console.error("Email could not be sent", error);
    throw new EmailError("We could not send the email just now. Please try again in a few minutes.");
  } finally {
    mailer.close();
  }
}
