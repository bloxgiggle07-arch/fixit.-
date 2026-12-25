export const PHOTO_BUCKET = "problem-images";
export const PROFILE_BUCKET = "profile-images";
export const MAX_PHOTO_BYTES = 1_500_000;

export function photoUrl(path: string, bucket: string = PHOTO_BUCKET) {
  return `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/${bucket}/${path}`;
}
