import { notFound } from "next/navigation";
import { z } from "zod";
import { GIFT_COLUMNS, type Gift } from "@/lib/gifts";
import { photoUrl } from "@/lib/photo-url";
import { requireWedding } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import { DeleteGift } from "../delete-gift";
import { GiftForm } from "../gift-form";

export default async function EditGiftPage({ params }: PageProps<"/dashboard/gifts/[id]">) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  await requireWedding(`/dashboard/gifts/${id}`);
  const supabase = await createClient();
  const { data: gift, error } = await supabase.from("gifts").select(GIFT_COLUMNS).eq("id", id).is("archived_at", null).maybeSingle<Gift>();
  if (error) throw new Error(`Could not load the gift: ${error.message}`);
  if (!gift) notFound();

  return (
    <div className="mx-auto grid max-w-[720px] gap-6">
      <h1 className="text-[clamp(30px,4vw,44px)] [overflow-wrap:anywhere]">{gift.title}</h1>
      <div className="rounded-3xl bg-card p-6 shadow-soft sm:p-8">
        <GiftForm gift={gift} image={photoUrl(gift.image_path)} />
      </div>
      <DeleteGift id={gift.id} title={gift.title} />
    </div>
  );
}
