import { createHash, timingSafeEqual } from "node:crypto";

/** Proves that a request comes from our own hourly timer. netlify/functions/send-emails.mts makes the same key. */
export function isScheduler(header: string | null) {
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!secret || !header) return false;
  const expected = Buffer.from(createHash("sha256").update(`wedwish-timer:${secret}`).digest("hex"));
  const given = Buffer.from(header.replace(/^Bearer /, ""));
  return given.length === expected.length && timingSafeEqual(given, expected);
}
