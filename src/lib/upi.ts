import QRCode from "qrcode";

export const MAX_AMOUNT = 1_000_000;

/** Reads what someone typed, such as "5,000" or "₹5000". Null when it is not a whole number of rupees. */
export function readAmount(text: string): number | null {
  const digits = text.replace(/[₹,\s]/g, "");
  if (!/^\d{1,7}$/.test(digits)) return null;
  const amount = Number(digits);
  return amount >= 1 && amount <= MAX_AMOUNT ? amount : null;
}

/** The standard UPI payment link, which Google Pay, PhonePe, Paytm and BHIM understand. */
export function upiLink(upiId: string, name: string, amount: number) {
  return `upi://pay?pa=${upiId}&pn=${encodeURIComponent(name)}&am=${amount}.00&cu=INR&tn=${encodeURIComponent("Wedding gift")}`;
}

export const upiQr = (link: string) =>
  QRCode.toDataURL(link, { width: 480, margin: 3, errorCorrectionLevel: "M", color: { dark: "#4a1a2c", light: "#ffffff" } });
