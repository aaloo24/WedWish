import { photoUrl } from "@/lib/photo-url";
import { requireWedding } from "@/lib/session";
import { CouplePhotoForm } from "./couple-photo-form";
import { UpiForm } from "./upi-form";
import { WeddingForm } from "./wedding-form";

export default async function WeddingDetailsPage() {
  const wedding = await requireWedding("/dashboard/wedding");
  return (
    <div className="grid gap-7">
      <h1 className="text-[clamp(30px,4vw,44px)]">Your wedding page</h1>
      <div className="grid items-start gap-6 lg:grid-cols-[5fr_7fr]">
        <section className="grid gap-4 rounded-3xl bg-card p-6 shadow-soft sm:p-8">
          <h2 className="text-[22px]">Couple photo</h2>
          <CouplePhotoForm key={wedding.photo_path} current={photoUrl(wedding.photo_path)} />
        </section>
        <section className="grid gap-4 rounded-3xl bg-card p-6 shadow-soft sm:p-8">
          <h2 className="text-[22px]">Details</h2>
          <WeddingForm wedding={wedding} />
        </section>
      </div>
      <section id="upi" className="grid gap-4 rounded-3xl bg-card p-6 shadow-soft sm:p-8">
        <div className="grid gap-2">
          <h2 className="text-[22px]">Receive money by UPI</h2>
          <p className="max-w-[44em] text-soft">
            For group and cash gifts, guests pay this UPI ID directly. WedWish never holds your money and never asks for your
            UPI PIN. Only guests who confirmed their email can see it.
          </p>
        </div>
        <UpiForm id={wedding.upi_id} name={wedding.upi_name} />
      </section>
    </div>
  );
}
