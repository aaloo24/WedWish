import { SubmitButton } from "@/components/form-parts";
import { requireWedding } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import { markAllRead } from "./actions";
import type { Notice } from "./load";

const when = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" });

export default async function NotificationsPage() {
  await requireWedding("/dashboard/notifications");
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("notifications")
    .select("id,message,created_at,read_at")
    .order("created_at", { ascending: false })
    .limit(100)
    .returns<Notice[]>();
  if (error) throw new Error(`Could not load the notifications: ${error.message}`);

  return (
    <div className="mx-auto grid max-w-[760px] gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-[clamp(30px,4vw,44px)]">Notifications</h1>
        {data.some((notice) => !notice.read_at) && (
          <form action={markAllRead}>
            <SubmitButton className="button-quiet">Mark all as read</SubmitButton>
          </form>
        )}
      </div>
      {data.length === 0 ? (
        <p className="rounded-3xl bg-card p-8 shadow-soft">When a guest chooses a gift, you will see it here.</p>
      ) : (
        <ul className="grid overflow-hidden rounded-3xl bg-card shadow-soft">
          {data.map((notice) => (
            <li
              key={notice.id}
              className={`grid gap-1 border-b border-line px-5 py-4 last:border-0 sm:px-7 ${notice.read_at ? "" : "bg-[#fff0d4]"}`}
            >
              <p className={`[overflow-wrap:anywhere] ${notice.read_at ? "" : "font-semibold"}`}>
                {!notice.read_at && <span className="sr-only">New: </span>}
                {notice.message}
              </p>
              <time dateTime={notice.created_at} className="text-sm text-soft">
                {when.format(new Date(notice.created_at))}
              </time>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
