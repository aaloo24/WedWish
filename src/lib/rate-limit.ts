import "server-only";
import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { createAdminClient } from "@/lib/supabase/admin";

async function visitorAddress() {
  // Set by Netlify itself, so a visitor cannot fake it.
  return (await headers()).get("x-nf-client-connection-ip") ?? "local";
}

/** True when this action has been tried too often from one address or for one email. */
export async function tooManyTries(action: string, email: string): Promise<boolean> {
  const admin = createAdminClient();
  const hour = 60 * 60;
  const limits = [
    { subject: `email:${email}`, max: 10 },
    { subject: `address:${await visitorAddress()}`, max: 40 },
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
