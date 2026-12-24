export const PHOTO_BUCKET = "problem-images";
export const MAX_PHOTO_BYTES = 1_500_000;

export function photoUrl(path: string) {
  return `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/${PHOTO_BUCKET}/${path}`;
}
