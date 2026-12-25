import Link from "next/link";
import { Logo } from "@/components/icons";

export default function NotFound() {
  return (
    <main className="gutter grid min-h-dvh place-items-center">
      <div className="grid max-w-md justify-items-center gap-5 text-center">
        <Logo />
        <h1 className="text-3xl">We could not find this page</h1>
        <p className="text-soft">
          Check the link for missing letters. A wedding page also stays hidden until the couple publishes it.
        </p>
        <Link href="/" className="button button-quiet">
          Go to WedWish
        </Link>
      </div>
    </main>
  );
}
