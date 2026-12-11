import { randomUUID } from "node:crypto";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";

export const UPLOAD_DIR = path.join(process.cwd(), "public", "uploads");
const MAX_BYTES = 5 * 1024 * 1024;

export class UploadError extends Error {
  constructor(message: string, public status = 400) {
    super(message);
  }
}

/** Real file type from magic bytes; the browser-sent MIME type is not trusted. */
export function sniff(b: Buffer): string | null {
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "jpg";
  if (b.length >= 8 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "png";
  if (b.length >= 12 && b.toString("ascii", 0, 4) === "RIFF" && b.toString("ascii", 8, 12) === "WEBP") return "webp";
  return null;
}

/** Validates (present, non-empty, <= 5MB, real JPG/PNG/WebP) and stores an image -> its /api/upload/<name> url. */
export async function saveImage(file: unknown, prefix = ""): Promise<string> {
  if (!(file instanceof File) || file.size === 0) throw new UploadError("No image attached");
  if (file.size > MAX_BYTES) throw new UploadError("Image is larger than 5MB", 413);
  const bytes = Buffer.from(await file.arrayBuffer());
  const ext = sniff(bytes);
  if (!ext) throw new UploadError("Please upload a JPG, PNG or WebP image", 415);
  const name = `${prefix}${Date.now()}-${randomUUID().slice(0, 8)}.${ext}`;
  await mkdir(UPLOAD_DIR, { recursive: true });
  await writeFile(path.join(UPLOAD_DIR, name), bytes);
  return `/api/upload/${name}`;
}

export const removeUpload = (url: string) => unlink(path.join(UPLOAD_DIR, path.basename(url))).catch(() => {});
