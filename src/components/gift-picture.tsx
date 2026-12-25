import { photoUrl } from "@/lib/photo-url";

/** A gift's photo, or a drawn gift box when the couple has not added one. */
export function GiftPicture({ path, title }: { path: string | null; title: string }) {
  const url = photoUrl(path);
  if (!url) {
    return (
      <span className="relative block aspect-13/11 w-full bg-[linear-gradient(165deg,#ffe1dc,#ffe6cb)]">
        {/* eslint-disable-next-line @next/next/no-img-element -- 8 KB, nothing to optimise */}
        <img src="/art/mini.webp" alt="" loading="lazy" className="absolute inset-0 m-auto h-3/4 w-full object-contain" />
      </span>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element -- shrunk before it was uploaded
    <img src={url} alt={title} loading="lazy" decoding="async" className="aspect-13/11 w-full bg-[#ffe6da] object-cover" />
  );
}
