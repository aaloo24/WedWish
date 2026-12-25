import { CopyButton } from "@/components/copy-button";
import { rupees } from "@/lib/gifts";
import { upiLink, upiQr } from "@/lib/upi";

type PayPanelProps = { upi: { id: string; name: string | null }; couple: string; amount: number };

/** Three ways to pay the couple directly. The money never passes through WedWish. */
export async function PayPanel({ upi, couple, amount }: PayPanelProps) {
  const link = upiLink(upi.id, upi.name || couple, amount);
  const qr = await upiQr(link);
  return (
    <div className="grid gap-5 rounded-2xl bg-[#ffeee4] p-5 sm:grid-cols-[200px_1fr] sm:items-center">
      {/* eslint-disable-next-line @next/next/no-img-element -- made on the spot, nothing to optimise */}
      <img
        src={qr}
        alt={`QR code to pay ${rupees(amount)} to ${upi.id}`}
        width={200}
        height={200}
        className="mx-auto rounded-2xl"
      />
      <div className="grid min-w-0 gap-3">
        <p>
          Scan this with any UPI app, or pay <strong className="font-semibold">{rupees(amount)}</strong> to
          <strong className="block font-semibold [overflow-wrap:anywhere]">{upi.id}</strong>
          {upi.name && <span className="block [overflow-wrap:anywhere]">Your app should show the name {upi.name}.</span>}
        </p>
        <div className="flex flex-wrap gap-2">
          <a href={link} className="button button-main px-4 sm:hidden">
            Open my UPI app
          </a>
          <CopyButton text={upi.id} label="Copy UPI ID" look="button-quiet px-4" />
        </div>
        <p className="text-sm text-soft sm:hidden">
          Some apps refuse payments opened from a website. If that happens, copy the UPI ID and pay it inside your app.
        </p>
      </div>
    </div>
  );
}
