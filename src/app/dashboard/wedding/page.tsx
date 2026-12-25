import { getLock } from "@/lib/page-lock";
import { photoUrl } from "@/lib/photo-url";
import { requireWedding } from "@/lib/session";
import { CloseOrDelete } from "./close-or-delete";
import { CouplePhotoForm } from "./couple-photo-form";
import { PasswordForm } from "./password-form";
import { UpiForm } from "./upi-form";
import { WeddingForm } from "./wedding-form";

export default async function WeddingDetailsPage() {
  const wedding = await requireWedding("/dashboard/wedding");
  const locked = Boolean(await getLock(wedding.id));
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
      <section id="password" className="grid gap-4 rounded-3xl bg-card p-6 shadow-soft sm:p-8">
        <div className="grid gap-2">
          <h2 className="text-[22px]">Page password</h2>
          <p className="max-w-[44em] text-soft">
            {locked
              ? "A password is on. Guests type it once on each phone or computer. We cannot show it to you, so keep it written down."
              : "Anyone with your link can open your page. Add a password if only invited guests should see it."}
          </p>
        </div>
        <PasswordForm key={String(locked)} locked={locked} />
      </section>
      <CloseOrDelete names={`${wedding.first_name} and ${wedding.second_name}`} status={wedding.status} />
    </div>
  );
}
