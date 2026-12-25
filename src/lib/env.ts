function required(name: string, value: string | undefined): string {
  if (!value) throw new Error(`${name} is missing. Add it to .env.local, then restart the app.`);
  return value;
}

// NEXT_PUBLIC_ values must be written out in full so Next.js can put them in browser code.
export const supabaseUrl = () => required("NEXT_PUBLIC_SUPABASE_URL", process.env.NEXT_PUBLIC_SUPABASE_URL);
export const supabasePublishableKey = () =>
  required("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
export const siteUrl = () =>
  required("NEXT_PUBLIC_SITE_URL", process.env.NEXT_PUBLIC_SITE_URL).replace(/\/+$/, "");
