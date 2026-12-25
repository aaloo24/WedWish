// WedWish database check. Run it with:
//   npm run check:database
// It makes two temporary couples, checks that neither can see the other's
// wedding, then deletes both. It never prints your keys.
import { createClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const publicKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const secretKey = process.env.SUPABASE_SECRET_KEY;
if (!url || !publicKey || !secretKey) {
  console.log("FAIL  Supabase settings are missing from .env.local");
  process.exit(1);
}

const connect = (key) => createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
const admin = connect(secretKey);
const visitor = connect(publicKey);
const users = [];
const weddings = [];
let failed = 0;

function report(what, ok, fix) {
  console.log(ok ? `PASS  ${what}` : `FAIL  ${what}\n      Fix: ${fix}`);
  if (!ok) failed++;
  return ok;
}
async function need(promise, what) {
  const { data, error } = await promise;
  if (error) throw new Error(`${what}: ${error.message}`);
  return data;
}

async function makeCouple(name) {
  const email = `wedwish-check-${randomUUID()}@example.com`;
  const password = randomUUID();
  const { user } = await need(admin.auth.admin.createUser({ email, password, email_confirm: true }), "Create test account");
  users.push(user.id);
  const client = connect(publicKey);
  await need(client.auth.signInWithPassword({ email, password }), "Log in to test account");
  const id = await need(client.rpc("create_wedding", { p_first_name: name, p_second_name: "Check" }), "Create test wedding");
  weddings.push(id);
  return { client, id };
}

const RERUN = "Run supabase/migrations/0001_core.sql in the Supabase SQL Editor, then try again.";
try {
  const settings = await admin.from("settings").select("max_active_weddings,max_guests_per_wedding").maybeSingle();
  if (report("The tables exist", !settings.error && settings.data, RERUN)) {
    const a = await makeCouple("First");
    const b = await makeCouple("Second");
    report("Couples can sign in and create a wedding", true);

    await need(a.client.from("gifts").insert({ wedding_id: a.id, title: "Test lamp", price: 100 }), "Add a test gift");
    const own = await a.client.from("gifts").select("id");
    report("A couple can add and see their own gifts", own.data?.length === 1, RERUN);

    const [seenWeddings, seenGifts, forged] = await Promise.all([
      b.client.from("weddings").select("id"),
      b.client.from("gifts").select("id"),
      b.client.from("gifts").insert({ wedding_id: a.id, title: "Forged", price: 1 }),
    ]);
    report(
      "Another couple cannot see or change it",
      seenWeddings.data?.length === 1 && seenWeddings.data[0].id === b.id && seenGifts.data?.length === 0 && Boolean(forged.error),
      RERUN,
    );

    const open = await Promise.all(
      ["weddings", "gifts", "guests", "reservations", "coupons", "payments"].map((table) => visitor.from(table).select("*").limit(1)),
    );
    report("Visitors cannot read any table", open.every(({ error }) => error), RERUN);
  }
} catch (error) {
  report(error.message, false, "Send Claude a screenshot of this message.");
} finally {
  const leftovers = [];
  if (weddings.length) leftovers.push((await admin.from("weddings").delete().in("id", weddings)).error);
  for (const id of users) leftovers.push((await admin.auth.admin.deleteUser(id)).error);
  const problem = leftovers.find(Boolean);
  if (problem) {
    report(
      `Clean up the test accounts (${problem.message})`,
      false,
      "In Supabase, open Authentication > Users and delete the ones starting with wedwish-check-.",
    );
  }
}
console.log(failed ? `\n${failed} check(s) failed.` : "\nAll good. The database is ready, and the test accounts were deleted.");
process.exitCode = failed ? 1 : 0;
