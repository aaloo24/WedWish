import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "@fontsource-variable/figtree";
import "@fontsource-variable/fraunces";
import "@fontsource/great-vibes";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"),
  title: { default: "WedWish: your dream wedding, your perfect gifts", template: "%s | WedWish" },
  description:
    "Make a wedding page, list the gifts you would love, and share one link. Guests reserve privately, so nobody buys the same gift twice.",
};

export const viewport: Viewport = { themeColor: "#fff4ed" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en-IN">
      <body>{children}</body>
    </html>
  );
}
