// Server-side checks for banner uploads: real file type, size and dimensions.
const MAX_BYTES = 1_500_000;
const MAX_SIDE = 2000;

type Banner = { data: Uint8Array<ArrayBuffer>; ext: "jpg" | "gif" | "webp"; type: string } | { error: string };

const text = (b: Uint8Array, from: number, to: number) => String.fromCharCode(...b.subarray(from, to));

/** Drops the hidden EXIF and XMP blocks (which can hold a location) from a WebP file. */
function cleanWebp(bytes: Uint8Array<ArrayBuffer>) {
  const parts: Uint8Array[] = [bytes.slice(0, 12)];
  let width = 0, height = 0;
  const u24 = (at: number) => bytes[at] | (bytes[at + 1] << 8) | (bytes[at + 2] << 16);
  for (let at = 12; at + 8 <= bytes.length; ) {
    const kind = text(bytes, at, at + 4);
    const size = (u24(at + 4) | (bytes[at + 7] << 24)) >>> 0;
    const end = at + 8 + size + (size % 2);
    if (at + 8 + size > bytes.length) return null;
    if (kind === "VP8X") { width = u24(at + 12) + 1; height = u24(at + 15) + 1; }
    else if (kind === "VP8 " && !width) { width = (bytes[at + 14] | (bytes[at + 15] << 8)) & 0x3fff; height = (bytes[at + 16] | (bytes[at + 17] << 8)) & 0x3fff; }
    else if (kind === "VP8L" && !width) { const v = (u24(at + 9) | (bytes[at + 12] << 24)) >>> 0; width = (v & 0x3fff) + 1; height = ((v >>> 14) & 0x3fff) + 1; }
    if (kind !== "EXIF" && kind !== "XMP ") {
      const chunk = bytes.slice(at, Math.min(end, bytes.length));
      if (kind === "VP8X") chunk[8] &= ~0x0c; // clear the "has EXIF / XMP" flags
      parts.push(chunk);
    }
    at = end;
  }
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  parts.reduce((offset, p) => { out.set(p, offset); return offset + p.length; }, 0);
  new DataView(out.buffer).setUint32(4, out.length - 8, true);
  return { data: out, width, height };
}

export async function readBanner(file: FormDataEntryValue | null): Promise<Banner> {
  if (!(file instanceof File) || file.size === 0) return { error: "Choose a picture first." };
  if (file.size > MAX_BYTES) return { error: "That file is too big. The limit is 1.5 MB." };
  const data = new Uint8Array(await file.arrayBuffer());
  const tooLarge = { error: `That picture is too large. Use one up to ${MAX_SIDE} pixels wide.` };

  if (data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff) return { data, ext: "jpg", type: "image/jpeg" };
  if (text(data, 0, 6) === "GIF89a" || text(data, 0, 6) === "GIF87a") {
    const width = data[6] | (data[7] << 8), height = data[8] | (data[9] << 8);
    if (!width || !height || width > MAX_SIDE || height > MAX_SIDE) return tooLarge;
    return { data, ext: "gif", type: "image/gif" };
  }
  if (text(data, 0, 4) === "RIFF" && text(data, 8, 12) === "WEBP") {
    const clean = cleanWebp(data);
    if (!clean || !clean.width) return { error: "That WebP file looks damaged." };
    if (clean.width > MAX_SIDE || clean.height > MAX_SIDE) return tooLarge;
    return { data: clean.data, ext: "webp", type: "image/webp" };
  }
  return { error: "Use a JPG, PNG, GIF or WebP picture." };
}
