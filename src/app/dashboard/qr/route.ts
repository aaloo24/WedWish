import { NextResponse } from "next/server";
import QRCode from "qrcode";
import { getMyWedding, getUser } from "@/lib/session";
import { weddingLink } from "@/lib/share";

/** The couple's QR code as a picture large enough to print on an invitation. */
export async function GET() {
  const wedding = (await getUser()) && (await getMyWedding());
  if (!wedding || wedding.status !== "active") return new NextResponse("Not found", { status: 404 });

  const png = await QRCode.toBuffer(weddingLink(wedding.slug), {
    width: 1200,
    margin: 4,
    errorCorrectionLevel: "M",
    color: { dark: "#6d1435", light: "#ffffff" },
  });
  return new NextResponse(new Uint8Array(png), {
    headers: {
      "Content-Type": "image/png",
      "Content-Disposition": `attachment; filename="${wedding.slug}-qr.png"`,
      "Cache-Control": "private, no-store",
    },
  });
}
