import { saveImage, UploadError } from "@/lib/uploads";

/** Staff only (see proxy.ts). multipart field "file" (menu image) -> { url } served by /api/upload/[file]. */
export async function POST(req: Request) {
  const form = await req.formData().catch(() => null);
  try {
    return Response.json({ url: await saveImage(form?.get("file")) });
  } catch (e) {
    if (e instanceof UploadError) return Response.json({ error: e.message }, { status: e.status });
    throw e;
  }
}
