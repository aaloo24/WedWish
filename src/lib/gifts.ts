import type { GroupStatus } from "@/lib/groups";

export const CATEGORIES = [
  "Kitchen",
  "Electronics",
  "Home appliances",
  "Furniture",
  "Home decor",
  "Travel",
  "Personal",
  "Experiences",
  "Family and kids",
  "Savings",
  "Other",
] as const;

export const PRIORITIES = { essential: "Essential", preferred: "Preferred", dream: "Dream gift" } as const;
export type Priority = keyof typeof PRIORITIES;

export type Gift = {
  id: string;
  kind: "single" | "group" | "cash";
  title: string;
  description: string;
  category: string;
  priority: Priority;
  price: number | null;
  product_url: string | null;
  image_path: string | null;
  art: string | null;
};

export const GIFT_COLUMNS = "id,kind,title,description,category,priority,price,product_url,image_path,art";

export const rupees = (amount: number) => `₹${amount.toLocaleString("en-IN")}`;

/** What a guest may know about a gift. It never says who is giving it, only whether it is them. */
export type GuestGift = Gift & {
  state: "free" | "taken" | "yours";
  group?: { target: number; pledged: number; status: GroupStatus; closes_at: string | null };
};

export type ReservationStatus = "reserved" | "purchased" | "received" | "cancelled" | "expired";
export const ACTIVE_STATUSES: ReservationStatus[] = ["reserved", "purchased", "received"];

/** "less than a day", "1 day" or "5 days" until a moment in the future. */
export function timeLeft(until: string) {
  const exact = (new Date(until).getTime() - Date.now()) / 86_400_000;
  if (exact < 1) return "less than a day";
  const days = Math.round(exact);
  return days === 1 ? "1 day" : `${days} days`;
}
