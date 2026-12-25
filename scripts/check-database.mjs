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
const RERUN_PHOTOS = "Run supabase/migrations/0002_photos_and_publishing.sql in the Supabase SQL Editor, then try again.";
const RERUN_RESERVE = "Run supabase/migrations/0003_reservations.sql in the Supabase SQL Editor, then try again.";
const RERUN_MONEY = "Run supabase/migrations/0004_group_and_cash_gifts.sql in the Supabase SQL Editor, then try again.";
const RERUN_IDEAS = "Run supabase/migrations/0005_gift_ideas_and_numbers.sql in the Supabase SQL Editor, then try again.";
const RERUN_PRIVACY = "Run supabase/migrations/0006_privacy_and_thanks.sql in the Supabase SQL Editor, then try again.";
const RERUN_EMAIL = "Run supabase/migrations/0007_email_and_speed.sql in the Supabase SQL Editor, then try again.";
const photos = [];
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

    // The smallest thing that counts as a JPEG here: only the first bytes matter.
    const picture = new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xd9])], { type: "image/jpeg" });
    const path = `${a.id}/${randomUUID()}.jpg`;
    const saved = await admin.storage.from("photos").upload(path, picture, { contentType: "image/jpeg" });
    if (!saved.error) photos.push(path);
    const viewed = saved.error ? null : await fetch(visitor.storage.from("photos").getPublicUrl(path).data.publicUrl);
    report("Photos can be saved and viewed", Boolean(viewed?.ok), RERUN_PHOTOS);

    const sneaky = `${a.id}/${randomUUID()}.jpg`;
    const refused = await b.client.storage.from("photos").upload(sneaky, picture, { contentType: "image/jpeg" });
    if (!refused.error) photos.push(sneaky);
    report("Only our server can add photos", Boolean(refused.error), RERUN_PHOTOS);

    const publish = await a.client.rpc("publish_with_coupon", { p_user: users[0], p_code: "ALOK24" });
    const wrongCode = await admin.rpc("publish_with_coupon", { p_user: users[0], p_code: "NOT-A-COUPON" });
    report(
      "Publishing works only through our server, with a real coupon",
      Boolean(publish.error) && ["coupon_not_valid", "no_space"].includes(wrongCode.error?.message),
      RERUN_PHOTOS,
    );

    const closed = await admin.rpc("create_guest_link", { p_wedding: a.id, p_email: "guest@example.com", p_name: "Guest" });
    const blocked = await a.client.rpc("create_guest_link", { p_wedding: a.id, p_email: "guest@example.com" });
    report(
      "Guest reservations are set up, and only our server can start one",
      closed.error?.message === "wedding_not_open" && Boolean(blocked.error),
      RERUN_RESERVE,
    );
    const clock = await admin.rpc("reservation_clock_is_on");
    report(
      "The 10-minute timer for reservations is on",
      clock.data === true,
      "In Supabase, open Integrations and turn on Cron. Then run this line in the SQL Editor:\n" +
        "      select cron.schedule('wedwish-reservations', '*/10 * * * *', 'select private.run_reservation_clock()');",
    );

    const group = await a.client.from("gifts").insert({ wedding_id: a.id, title: "Test fridge", price: 45000, kind: "group" });
    const mine = await a.client.rpc("group_progress", { p_wedding: a.id });
    const theirs = await b.client.rpc("group_progress", { p_wedding: a.id });
    report(
      "Group gifts are set up, and each couple sees only their own",
      !group.error && mine.data?.length === 1 && mine.data[0].target === 45000 && theirs.data?.length === 0,
      RERUN_MONEY,
    );
    const upi = await a.client.from("weddings").update({ upi_id: "check@example", upi_name: "Check" }).eq("id", a.id);
    const payment = { p_wedding: a.id, p_session: "none", p_gift: a.id, p_amount: 1, p_note: "" };
    const asServer = await admin.rpc("record_cash_gift", payment);
    const asCouple = await a.client.rpc("record_cash_gift", payment);
    const forgedPayment = await a.client.from("pledges").update({ status: "paid" }).eq("wedding_id", a.id);
    report(
      "A UPI ID can be saved, and nobody can invent a payment",
      !upi.error && asServer.error?.message === "not_signed_in" && Boolean(asCouple.error) && Boolean(forgedPayment.error),
      RERUN_MONEY,
    );

    const ideas = await a.client.from("catalog_items").select("id").eq("kind", "single");
    const firstIdea = ideas.data?.[0]?.id;
    const once = await a.client.rpc("add_gift_idea", { p_item: firstIdea });
    const twice = await a.client.rpc("add_gift_idea", { p_item: firstIdea });
    report(
      "Gift ideas are ready, and each can be added only once",
      (ideas.data?.length ?? 0) > 20 && !once.error && twice.error?.message === "already_added",
      RERUN_IDEAS,
    );
    const counted = await a.client.rpc("wedding_numbers", { p_wedding: a.id });
    const notTheirs = await b.client.rpc("wedding_numbers", { p_wedding: a.id });
    report("The dashboard numbers are right and private", counted.data?.gifts === 3 && notTheirs.data?.gifts === 0, RERUN_IDEAS);

    const lock = await admin.from("page_locks").insert({ wedding_id: a.id, password_hash: "x".repeat(60) });
    const peek = await a.client.from("page_locks").select("password_hash");
    const guestList = await a.client.rpc("guest_list", { p_wedding: a.id });
    report("Page passwords are kept secret, and the guest list works", !lock.error && Boolean(peek.error) && !guestList.error, RERUN_PRIVACY);
    const page = await admin.rpc("open_page", { p_slug: "no-such-page" });
    const peekEmails = await a.client.rpc("take_emails", { p_most: 1 });
    report("Emails to guests are set up, and only our server can read them", !page.error && Boolean(peekEmails.error), RERUN_EMAIL);
    const byCouple = await a.client.rpc("delete_wedding", { p_user: users[1] });
    const byServer = await admin.rpc("delete_wedding", { p_user: users[1] });
    const left = await admin.from("weddings").select("id").in("id", weddings);
    report(
      "A wedding can be deleted, only through our server, without touching others",
      Boolean(byCouple.error) && !byServer.error && left.data?.length === 1 && left.data[0].id === a.id,
      RERUN_PRIVACY,
    );
  }
} catch (error) {
  report(error.message, false, "Send Claude a screenshot of this message.");
} finally {
  const leftovers = [];
  if (photos.length) leftovers.push((await admin.storage.from("photos").remove(photos)).error);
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
