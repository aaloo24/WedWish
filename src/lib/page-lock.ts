import "server-only";
import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { cache } from "react";
import { createAdminClient } from "@/lib/supabase/admin";

const COOKIE = "wedwish-door";
const NINETY_DAYS = 60 * 60 * 24 * 90;

// Guests copy this from a card or a message, so capitals and stray spaces do not matter.
const tidy = (password: string) => password.normalize("NFKC").trim().toLowerCase();

const scramble = (password: string, salt: string) =>
  new Promise<Buffer>((resolve, reject) =>
    scrypt(tidy(password), salt, 32, (error, key) => (error ? reject(error) : resolve(key))),
  );

/** The scrambled password of a wedding page, or null when anyone with the link may open it. */
export const getLock = cache(async (weddingId: string): Promise<string | null> => {
  const { data, error } = await createAdminClient()
    .from("page_locks")
    .select("password_hash")
    .eq("wedding_id", weddingId)
    .maybeSingle<{ password_hash: string }>();
  if (error) throw new Error(`Could not check the page password: ${error.message}`);
  return data?.password_hash ?? null;
});

/** Check who is asking before calling this. Null turns the password off. */
export async function setLock(weddingId: string, password: string | null) {
  const table = createAdminClient().from("page_locks");
  const salt = randomBytes(16).toString("hex");
  const { error } =
    password === null
      ? await table.delete().eq("wedding_id", weddingId)
      : await table.upsert({
          wedding_id: weddingId,
          password_hash: `${salt}:${(await scramble(password, salt)).toString("hex")}`,
        });
  if (error) throw error;
}

export async function opensLock(lock: string, password: string) {
  const [salt, key] = lock.split(":");
  return timingSafeEqual(await scramble(password, salt), Buffer.from(key, "hex"));
}

// The pass depends on the scrambled password, so changing the password ends every old pass.
const passFor = (lock: string) => createHash("sha256").update(`door:${lock}`).digest("hex");

export async function giveDoorPass(slug: string, lock: string) {
  (await cookies()).set(COOKIE, passFor(lock), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: `/wedding/${slug}`,
    maxAge: NINETY_DAYS,
  });
}

export async function hasDoorPass(lock: string) {
  return (await cookies()).get(COOKIE)?.value === passFor(lock);
}
