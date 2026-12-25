export const CATEGORIES = [
  "Kitchen",
  "Electronics",
  "Home appliances",
  "Furniture",
  "Home decor",
  "Travel",
  "Personal",
  "Experiences",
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
};

export const GIFT_COLUMNS = "id,kind,title,description,category,priority,price,product_url,image_path";

export const rupees = (amount: number) => `₹${amount.toLocaleString("en-IN")}`;
