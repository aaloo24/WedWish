import { NextResponse } from "next/server";
import { emailSettings } from "@/lib/email/send";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

/** Says whether the site works, without giving away why not. */
export async function GET() {
  let database = false;
  try {
    const { error } = await createAdminClient().from("settings").select("wedding_price").single();
    database = !error;
    if (error) console.error("Health check: database", error);
  } catch (error) {
    console.error("Health check: database", error);
  }
  const email = Boolean(emailSettings());
  return NextResponse.json({ database, email }, { status: database && email ? 200 : 503, headers: { "Cache-Control": "no-store" } });
}
