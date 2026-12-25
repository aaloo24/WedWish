import { siteUrl } from "@/lib/env";

export const weddingLink = (slug: string) => `${siteUrl()}/wedding/${slug}`;

export const whatsappLink = (text: string) => `https://wa.me/?text=${encodeURIComponent(text)}`;
