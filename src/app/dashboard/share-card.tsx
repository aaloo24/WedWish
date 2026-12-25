import QRCode from "qrcode";
import { CopyButton } from "@/components/copy-button";
import { getLock } from "@/lib/page-lock";
import { weddingLink, whatsappLink } from "@/lib/share";
import type { Wedding } from "@/lib/session";

export async function ShareCard({ wedding }: { wedding: Wedding }) {
  const link = weddingLink(wedding.slug);
  const qr = await QRCode.toDataURL(link, {
    width: 400,
    margin: 4,
    errorCorrectionLevel: "M",
    color: { dark: "#6d1435", light: "#ffffff" },
  });
  const locked = Boolean(await getLock(wedding.id));
  const onThisComputer = /^https?:\/\/(localhost|127\.)/.test(link);

  return (
    <section className="flex flex-wrap items-center gap-7 rounded-3xl bg-[linear-gradient(120deg,#ffd9d3,#ffe4c4)] p-6 sm:p-8">
      {/* eslint-disable-next-line @next/next/no-img-element -- made on the spot */}
      <img src={qr} alt="QR code that opens your wedding page" width={190} height={190} className="rounded-2xl" />
      <div className="grid min-w-0 flex-1 basis-72 gap-4">
        <h2 className="text-[26px]">Share your page</h2>
        <p className="font-semibold [overflow-wrap:anywhere]">{link}</p>
        <div className="flex flex-wrap gap-3">
          <CopyButton text={link} />
          <a
            href={whatsappLink(
              `${wedding.first_name} and ${wedding.second_name} would love you to see their wedding page: ${link}`,
            )}
            target="_blank"
            rel="noopener noreferrer"
            className="button button-quiet"
          >
            Share on WhatsApp
          </a>
          <a href="/dashboard/qr" download className="button button-quiet">
            Download QR code
          </a>
          <a href={`/wedding/${wedding.slug}`} className="button button-quiet">
            Open the page
          </a>
        </div>
        {locked && (
          <p className="text-[15px]">Your page has a password, so send it to your guests along with the link.</p>
        )}
        {onThisComputer && (
          <p className="text-[15px]">
            WedWish is running on your own computer, so this link and QR code do not open on phones yet. Do not print
            them until the site is online.
          </p>
        )}
      </div>
    </section>
  );
}
