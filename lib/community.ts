import { createClient } from "@/lib/supabase/client";
export { CATEGORIES } from "./categories";

/** Permission bits. Must match supabase/servers.sql, which is what actually enforces them. */
export const P = {
  view: 1, send: 2, history: 4, attach: 8, react: 16, threads: 32, manageMessages: 64, manageChannel: 128,
  connect: 256, speak: 512, manageServer: 1024, manageRoles: 2048, kick: 4096, ban: 8192, timeout: 16384,
  reports: 32768, manageInvites: 65536, invite: 131072, emojis: 262144, events: 524288, approve: 1048576,
} as const;

export const CHANNEL_PERMS: [number, string][] = [
  [P.view, "View channel"], [P.send, "Send messages"], [P.history, "Read message history"], [P.attach, "Attach files"],
  [P.react, "Add reactions"], [P.threads, "Create threads"], [P.manageMessages, "Manage messages"],
  [P.manageChannel, "Manage channel settings"], [P.connect, "Connect to voice"], [P.speak, "Speak in voice"],
];
export const SERVER_PERMS: [number, string][] = [
  [P.manageServer, "Manage server (sees every channel)"], [P.manageRoles, "Manage roles"], [P.kick, "Kick members"],
  [P.ban, "Ban members"], [P.timeout, "Timeout members"], [P.reports, "Review reports and audit log"],
  [P.manageInvites, "Manage invites and custom codes"], [P.invite, "Create invites"], [P.emojis, "Manage emojis and stickers"],
  [P.events, "Manage events"], [P.approve, "Approve and verify members"],
];
export const STAFF = P.manageServer | P.manageRoles | P.manageChannel | P.kick | P.ban | P.timeout | P.reports
  | P.manageInvites | P.emojis | P.approve;


export type Server = {
  id: string; owner_id: string; name: string; description: string; category: string; icon_path: string | null;
  banner_path: string | null; is_public: boolean; join_approval: boolean; require_verification: boolean;
  verify_rules: string; verify_min_days: number; verify_staff: boolean; verify_role_id: string | null;
  welcome_enabled: boolean; welcome_message: string; welcome_channel_id: string | null; member_count: number;
  xp: number; level: number; featured: boolean;
};
export type Category = { id: string; name: string; position: number };
export type Channel = {
  id: string; server_id: string; category_id: string | null; name: string; type: "text" | "voice" | "announcement";
  description: string; is_private: boolean; slowmode: number; position: number;
};
export type Role = { id: string; name: string; color: string; position: number; perms: number; kind: string };
export type Member = {
  user_id: string; username: string; avatar_path: string | null; frame: string | null; joined_at: string;
  verified: boolean; timeout_until: string | null; xp: number; messages: number; role_ids: string[];
  status: "online" | "idle" | "offline"; voice: string | null;
};
export type Emoji = { id: string; name: string; kind: "emoji" | "sticker"; collection: string; path: string };
export type Access = { perms: number; rank: number; channels: Record<string, number> };
export type Attachment = { path: string; name: string; type: string; size: number };

export const db = createClient;

export const assetUrl = (path: string) => `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/server-assets/${path}`;

/** Member progress badges, from XP earned in one server. */
export const RANKS: [number, string][] = [[0, "Newcomer"], [50, "Regular"], [200, "Contributor"], [600, "Pillar"], [1500, "Legend"]];
export const rankName = (xp: number) => [...RANKS].reverse().find(([need]) => xp >= need)![1];

export function friendly(message: string) {
  const m = message.toLowerCase();
  const slow = /slowmode:(\d+)/.exec(m);
  if (slow) return `Slow mode is on. Wait ${slow[1]}s.`;
  const map: [string, string][] = [
    ["slow down", "You're going too fast. Wait a moment."], ["banned", "You are banned from this server."],
    ["invite not valid", "That invite has expired, was revoked or is used up."], ["invite required", "This server needs an invite."],
    ["server limit", "You can own up to 5 servers."], ["duplicate key", "That already exists. Try another name."],
    ["row-level security", "You don't have permission to do that."], ["not allowed", "You don't have permission to do that."],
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
  const { data } = await db().auth.getSession();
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
