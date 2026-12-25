import type { createClient } from "@/lib/supabase/server";
import { MAX_PHOTO_BYTES } from "@/lib/photos";

type Client = Awaited<ReturnType<typeof createClient>>;

/** Uploads the chosen picture, if any, into the member's own folder. */
export async function saveImage(supabase: Client, bucket: string, userId: string, file: FormDataEntryValue | null) {
  if (!(file instanceof File) || file.size === 0) return { path: null, error: "" };
  const head = new Uint8Array(await file.slice(0, 3).arrayBuffer());
  const isJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
  if (!isJpeg || file.size > MAX_PHOTO_BYTES) return { path: null, error: "Please choose a different picture." };
  const path = `${userId}/${crypto.randomUUID()}.jpg`;
  const { error } = await supabase.storage.from(bucket)
    .upload(path, file, { contentType: "image/jpeg", cacheControl: "31536000" });
  return error ? { path: null, error: "Could not upload the picture. Please try again." } : { path, error: "" };
}

export async function removeImage(supabase: Client, bucket: string, path: string | null | undefined) {
  if (path) await supabase.storage.from(bucket).remove([path]);
}
