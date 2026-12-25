import "server-only";
import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { createAdminClient } from "@/lib/supabase/admin";

async function visitorAddress() {
  // Set by Netlify itself, so a visitor cannot fake it.
  return (await headers()).get("x-nf-client-connection-ip") ?? "local";
}

/** True when this action has been tried too often from one address or by one person (an email or account id). */
export async function tooManyTries(action: string, person: string, perPerson = 10, perAddress = Math.max(40, perPerson * 2)): Promise<boolean> {
  const admin = createAdminClient();
  const hour = 60 * 60;
  const limits = [
    { subject: `email:${person}`, max: perPerson },
    { subject: `address:${await visitorAddress()}`, max: perAddress },
  ];
  const results = await Promise.all(
    limits.map(({ subject, max }) =>
      admin.rpc("check_rate_limit", {
        // Stored as a fingerprint, so this table holds no email addresses.
        p_key: `${action}:${createHash("sha256").update(subject).digest("hex")}`,
        p_max: max,
        p_seconds: hour,
      }),
    ),
  );
  for (const { error } of results) if (error) throw new Error(`Rate limit check failed: ${error.message}`);
  return results.some(({ data }) => data === false);
}
