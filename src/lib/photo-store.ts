import "server-only";
import { randomUUID } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";

const MAX_BYTES = 1_572_864; // 1.5 MB, the same as the storage bucket

export class PhotoError extends Error {}

/** Saves a photo in the wedding's own folder and returns its path. Check who is asking before calling this. */
export async function savePhoto(weddingId: string, value: FormDataEntryValue | null): Promise<string> {
  if (!(value instanceof File) || value.size === 0) throw new PhotoError("Choose a picture first.");
  if (value.size > MAX_BYTES) throw new PhotoError("This picture is too large. Please choose another one.");
  const bytes = new Uint8Array(await value.arrayBuffer());
  const isJpeg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (!isJpeg) throw new PhotoError("This picture could not be read. Try a JPG or PNG.");

  const path = `${weddingId}/${randomUUID()}.jpg`;
  const { error } = await createAdminClient()
    .storage.from("photos")
    .upload(path, bytes, { contentType: "image/jpeg", cacheControl: "31536000" });
  if (error) throw new Error(`Photo upload failed: ${error.message}`);
  return path;
}

/** Removes a photo that is no longer used. A failure only wastes a little space, so it is logged, not shown. */
export async function removePhoto(path: string | null) {
  if (!path) return;
  const { error } = await createAdminClient().storage.from("photos").remove([path]);
  if (error) console.error("Old photo was not removed", error);
}

/** Empties a deleted wedding's photo folder. */
export async function removeAllPhotos(weddingId: string) {
  const store = createAdminClient().storage.from("photos");
  for (let round = 0; round < 10; round++) {
    const { data, error } = await store.list(weddingId, { limit: 100 });
    if (error) return console.error("Photos of a deleted wedding could not be listed", weddingId, error);
    if (data.length === 0) return;
    const removed = await store.remove(data.map(({ name }) => `${weddingId}/${name}`));
    if (removed.error) return console.error("Photos of a deleted wedding were not removed", weddingId, removed.error);
  }
}
