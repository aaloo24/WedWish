import type { Gift } from "@/lib/gifts";
import { photoUrl } from "@/lib/photo-url";

/** A gift's photo. Without one: the drawing from our gift ideas, or a gift box. */
export function GiftPicture({ gift }: { gift: Pick<Gift, "title" | "image_path" | "art"> }) {
  const url = photoUrl(gift.image_path);
  if (!url) {
    return (
      <span className="relative block aspect-13/11 w-full bg-[linear-gradient(165deg,#ffe1dc,#ffe6cb)]">
        {/* eslint-disable-next-line @next/next/no-img-element -- under 15 KB, nothing to optimise */}
        <img
          src={`/art/${gift.art ?? "mini"}.webp`}
          alt=""
          loading="lazy"
          className={`absolute inset-0 m-auto w-full object-contain ${gift.art ? "h-full" : "h-3/4"}`}
        />
      </span>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element -- shrunk before it was uploaded
    <img src={url} alt={gift.title} loading="lazy" decoding="async" className="aspect-13/11 w-full bg-[#ffe6da] object-cover" />
  );
}
