import { createHash } from "node:crypto";

// Every hour, asks the site to send waiting emails, such as "your reservation ends soon".
// It also keeps the free Supabase project awake.
export default async function askToSendEmails() {
  const { URL: site, SUPABASE_SECRET_KEY: secret } = process.env;
  if (!site || !secret) throw new Error("The site address or SUPABASE_SECRET_KEY is missing.");
  const key = createHash("sha256").update(`wedwish-timer:${secret}`).digest("hex");
  const response = await fetch(`${site}/api/send-emails`, { method: "POST", headers: { Authorization: `Bearer ${key}` } });
  console.log("Waiting emails:", response.status, await response.text());
}

export const config = { schedule: "7 * * * *" };
