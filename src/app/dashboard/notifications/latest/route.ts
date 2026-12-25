import { NextResponse } from "next/server";
import { getUser } from "@/lib/session";
import { loadLatest } from "../load";

/** Asked by the open dashboard every 30 seconds, so new notifications can pop up. */
export async function GET() {
  if (!(await getUser())) return NextResponse.json({ error: "Not logged in" }, { status: 401 });
  return NextResponse.json(await loadLatest(), { headers: { "Cache-Control": "private, no-store" } });
}
