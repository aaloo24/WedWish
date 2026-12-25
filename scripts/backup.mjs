// Saves a copy of your WedWish data and photos on this computer. Run it with:
//   npm run backup
// The copy holds guests' names and emails. Keep it private. Git ignores the backups folder.
import { createClient } from "@supabase/supabase-js";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

const { NEXT_PUBLIC_SUPABASE_URL: url, SUPABASE_SECRET_KEY: key } = process.env;
if (!url || !key) {
  console.log("FAIL  Supabase settings are missing from .env.local");
  process.exit(1);
}
const admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

// Every table, with the column that keeps its pages in order. Passwords and private links are left out.
const TABLES = {
  settings: "only_row",
  coupons: "code",
  catalog_items: "id",
  weddings: "id",
  wedding_hosts: "user_id",
  guests: "id",
  gifts: "id",
  reservations: "id",
  gift_groups: "id",
  pledges: "id",
  cash_gifts: "id",
  thank_yous: "guest_id",
  quiz_answers: "wedding_id",
  notifications: "id",
  payments: "id",
  audit_logs: "id",
};
const PAGE = 1000;

const folder = join("backups", new Date().toISOString().slice(0, 16).replace("T", "-").replace(":", ""));
try {
  const data = {};
  for (const [table, order] of Object.entries(TABLES)) {
    data[table] = [];
    for (let from = 0; ; from += PAGE) {
      const { data: rows, error } = await admin.from(table).select("*").order(order).range(from, from + PAGE - 1);
      if (error) throw new Error(`${table}: ${error.message}`);
      data[table].push(...rows);
      if (rows.length < PAGE) break;
    }
  }
  data.accounts = [];
  for (let page = 1; ; page++) {
    const { data: found, error } = await admin.auth.admin.listUsers({ page, perPage: PAGE });
    if (error) throw new Error(`accounts: ${error.message}`);
    data.accounts.push(...found.users.map(({ id, email, created_at }) => ({ id, email, created_at })));
    if (found.users.length < PAGE) break;
  }

  await mkdir(folder, { recursive: true });
  await writeFile(join(folder, "data.json"), JSON.stringify(data, null, 1));

  const photos = [...data.weddings.map((row) => row.photo_path), ...data.gifts.map((row) => row.image_path)].filter(Boolean);
  for (const path of photos) {
    const { data: file, error } = await admin.storage.from("photos").download(path);
    if (error) throw new Error(`photo ${path}: ${error.message}`);
    await mkdir(join(folder, "photos", path, ".."), { recursive: true });
    await writeFile(join(folder, "photos", path), Buffer.from(await file.arrayBuffer()));
  }
  console.log(`Saved in ${folder}`);
  console.log(`${data.weddings.length} wedding(s), ${data.gifts.length} gifts, ${data.guests.length} guests, ${photos.length} photos.`);
} catch (error) {
  console.log(`FAIL  The backup is not complete. ${error.message}`);
  process.exitCode = 1;
}
