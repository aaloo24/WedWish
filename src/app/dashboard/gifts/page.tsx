import Link from "next/link";
import { GiftPicture } from "@/components/gift-picture";
import { GIFT_COLUMNS, PRIORITIES, rupees, type Gift } from "@/lib/gifts";
import { requireWedding } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";

export default async function GiftsPage() {
  await requireWedding("/dashboard/gifts");
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("gifts")
    .select(GIFT_COLUMNS)
    .is("archived_at", null)
    .order("created_at", { ascending: false })
    .returns<Gift[]>();
  if (error) throw new Error(`Could not load the gifts: ${error.message}`);

  return (
    <div className="grid gap-7">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-[clamp(30px,4vw,44px)]">Your wishlist</h1>
        {data.length > 0 && (
          <Link href="/dashboard/gifts/new" className="button button-main">
            Add a gift
          </Link>
        )}
      </div>
      {data.length === 0 ? (
        <div className="grid justify-items-center gap-4 rounded-3xl bg-card px-6 py-14 text-center shadow-soft">
          <h2 className="text-2xl">Add your first gift</h2>
          <p className="max-w-[34em] text-soft">
            Start with something for your new home. You need its name and price; a picture and a shop link help guests
            choose.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <Link href="/dashboard/gifts/new" className="button button-main">
              Add a gift
            </Link>
            <Link href="/dashboard/ideas" className="button button-quiet">
              Get gift ideas
            </Link>
          </div>
        </div>
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">
          {data.map((gift) => (
            <li key={gift.id}>
              <Link
                href={`/dashboard/gifts/${gift.id}`}
                className="flex h-full flex-col overflow-hidden rounded-[20px] bg-card shadow-soft transition-transform hover:-translate-y-1"
              >
                <GiftPicture gift={gift} />
                <span className="grid gap-1 p-4">
                  <span className="text-[17px] font-semibold [overflow-wrap:anywhere]">{gift.title}</span>
                  <span className="font-semibold">{gift.price === null ? "Any amount" : rupees(gift.price)}</span>
                  <span className="text-[15px] text-soft">
                    {gift.kind === "group" ? "Group gift" : gift.kind === "cash" ? "Cash gift" : PRIORITIES[gift.priority]}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
