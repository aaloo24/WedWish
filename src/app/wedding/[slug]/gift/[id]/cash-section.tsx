import Link from "next/link";
import { Field, FormError, SubmitButton, TextArea } from "@/components/form-parts";
import { rupees } from "@/lib/gifts";
import { readAmount } from "@/lib/upi";
import { sayCashPaid } from "../../actions";
import { AskFirst } from "../../ask-first";
import { loadUpi } from "../../load";
import { PayPanel } from "../../pay-panel";
import { ReserveForm } from "./reserve-form";

type CashSectionProps = {
  giftId: string;
  weddingId: string;
  slug: string;
  couple: string;
  known: boolean;
  typed: string | null;
};

export async function CashSection({ giftId, weddingId, slug, couple, known, typed }: CashSectionProps) {
  const amount = typed === null ? null : readAmount(typed);
  const upi = known && amount ? await loadUpi(weddingId) : null;
  return (
    <section className="grid gap-4 rounded-3xl bg-card p-6 shadow-soft sm:p-8">
      <h2 className="text-2xl">{upi ? `Give ${rupees(amount ?? 0)}` : "Give any amount"}</h2>
      {!known ? (
        <>
          <p>First, confirm your email. Then you choose the amount and pay {couple} directly by UPI.</p>
          <ReserveForm slug={slug} giftId={giftId} waiting="Then you can choose the amount." />
        </>
      ) : upi && amount ? (
        <>
          <PayPanel upi={upi} couple={couple} amount={amount} />
          <Link href={`/wedding/${slug}/gift/${giftId}`} className="justify-self-start font-semibold text-wine underline">
            Choose a different amount
          </Link>
          <AskFirst
            action={sayCashPaid.bind(null, slug, giftId, amount)}
            label="I have paid"
            question={`Did your UPI app show that ${rupees(amount)} was paid? ${couple} will check their bank and confirm it.`}
            yes="Yes, I have paid"
          >
            <div className="w-full">
              <TextArea label="Message for the couple (optional)" name="note" rows={3} maxLength={500} />
            </div>
          </AskFirst>
        </>
      ) : (
        <form className="grid gap-4">
          <Field
            label="Amount in rupees"
            name="amount"
            inputMode="numeric"
            required
            maxLength={12}
            defaultValue={typed ?? ""}
            hint="Many banks allow up to ₹1,00,000 a day by UPI."
          />
          <FormError>{typed !== null ? "Enter the amount in whole rupees, like 2000. The most is ₹10,00,000." : ""}</FormError>
          <SubmitButton>Continue to pay</SubmitButton>
        </form>
      )}
    </section>
  );
}
