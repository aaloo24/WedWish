import { NextResponse } from "next/server";
import { sendUpdates } from "@/lib/email/updates";
import { isScheduler } from "@/lib/scheduler-key";

/** Called every hour by netlify/functions/send-emails.mts. */
export async function POST(request: Request) {
  if (!isScheduler(request.headers.get("authorization"))) return new NextResponse("Not found", { status: 404 });
  try {
    return NextResponse.json({ sent: await sendUpdates() });
  } catch (error) {
    console.error("Hourly emails failed", error);
    return NextResponse.json({ sent: null }, { status: 500 });
  }
}
