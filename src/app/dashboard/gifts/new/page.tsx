import { requireWedding } from "@/lib/session";
import { GiftForm } from "../gift-form";

export default async function NewGiftPage() {
  await requireWedding("/dashboard/gifts/new");
  return (
    <div className="mx-auto grid max-w-[720px] gap-6">
      <h1 className="text-[clamp(30px,4vw,44px)]">Add a gift</h1>
      <div className="rounded-3xl bg-card p-6 shadow-soft sm:p-8">
        <GiftForm />
      </div>
    </div>
  );
}
