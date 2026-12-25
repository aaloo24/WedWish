import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";

export type Wedding = {
  id: string;
  slug: string;
  first_name: string;
  second_name: string;
  wedding_date: string | null;
  venue: string;
  welcome_message: string;
  photo_path: string | null;
  reservation_days: number;
  upi_id: string | null;
  upi_name: string | null;
  status: "draft" | "active" | "closed";
};

/** The logged-in person, checked once per page load, or null. */
export const getUser = cache(async () => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) return null;
  return { id: data.claims.sub, email: typeof data.claims.email === "string" ? data.claims.email : "" };
});

export async function requireUser(next = "/dashboard") {
  const user = await getUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(next)}`);
  return user;
}

/** The wedding this couple manages. The database only ever returns their own. */
export const getMyWedding = cache(async (): Promise<Wedding | null> => {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("weddings")
    .select("id,slug,first_name,second_name,wedding_date,venue,welcome_message,photo_path,reservation_days,upi_id,upi_name,status")
    .limit(1)
    .maybeSingle<Wedding>();
  if (error) throw new Error(`Could not load the wedding: ${error.message}`);
  return data;
});

/** For pages that make sense only once a wedding exists. */
export async function requireWedding(next: string) {
  await requireUser(next);
  const wedding = await getMyWedding();
  if (!wedding) redirect("/dashboard");
  return wedding;
}
