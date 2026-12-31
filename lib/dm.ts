import { createClient } from "@/lib/supabase/client";

// Helpers for private messages.
export const DM_FIELDS = "id, sender_id, recipient_id, body, created_at, read_at, reply_to, attachments, edited_at, deleted_at";
export type Attachment = { path: string; name: string; type: string; size: number };

export function friendly(message: string) {
  const m = message.toLowerCase();
  const map: [string, string][] = [
    ["row-level security", "You can't send messages to this member."], ["not allowed", "You can't do that."],
    ["account suspended", "Your account is suspended."], ["check constraint", "Please check what you entered."],
    ["failed to fetch", "No connection. Check your internet and try again."],
  ];
  const hit = map.find(([key]) => m.includes(key));
  if (hit) return hit[1];
  // Our own database messages are short and readable.
  return message.length < 60 ? message[0].toUpperCase() + message.slice(1) + "." : "Something went wrong. Please try again.";
}

export const FILE_TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif", "application/pdf", "text/plain", "application/zip", "audio/mpeg", "video/mp4"];
export const MAX_FILE = 8 * 1024 * 1024;

export function checkFile(file: File) {
  if (!FILE_TYPES.includes(file.type)) return `${file.name}: this file type isn't allowed.`;
  if (file.size > MAX_FILE) return `${file.name}: files can be up to 8 MB.`;
  return "";
}

/** Uploads with a progress callback. The storage rules decide whether this user may write to the path. */
export async function upload(bucket: string, folder: string, file: File, progress: (pct: number) => void): Promise<Attachment> {
  const { data } = await createClient().auth.getSession();
  const ext = (/\.([a-z0-9]{1,5})$/i.exec(file.name)?.[1] ?? "bin").toLowerCase();
  const path = `${folder}/${crypto.randomUUID()}.${ext}`;
  await new Promise<void>((done, fail) => {
    const x = new XMLHttpRequest();
    x.open("POST", `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/${bucket}/${path}`);
    x.setRequestHeader("authorization", `Bearer ${data.session?.access_token}`);
    x.setRequestHeader("apikey", process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!);
    x.setRequestHeader("content-type", file.type);
    x.upload.onprogress = (e) => e.lengthComputable && progress(Math.round((e.loaded / e.total) * 100));
    x.onload = () => (x.status < 300 ? done() : fail(new Error("The file was not accepted.")));
    x.onerror = () => fail(new Error("failed to fetch"));
    x.send(file);
  });
  return { path, name: file.name.slice(-120), type: file.type, size: file.size };
}

export const EMOJI = ["👍", "❤️", "😂", "🎉", "🔥", "👀", "✅", "🙏", "😮", "😢", "😡", "💯", "🤔", "👏", "🙌", "💡", "🚀", "⭐", "😎", "🥳", "😅", "🤝", "📌", "❓"];
