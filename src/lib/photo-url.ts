import { supabaseUrl } from "@/lib/env";

/** The public address of a stored photo, or null when there is none. */
export const photoUrl = (path: string | null) =>
  path ? `${supabaseUrl()}/storage/v1/object/public/photos/${path}` : null;
