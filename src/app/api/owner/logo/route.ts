import { NextResponse } from "next/server";
import { getAuthenticatedOwnerContext } from "@/lib/owner/auth";

const MAX_BYTES = 2 * 1024 * 1024; // 2 MB

function detectImageType(buffer: Buffer): { mime: string; ext: string } | null {
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    return { mime: "image/png", ext: "png" };
  }
  // JPEG: FF D8 FF
  if (
    buffer.length >= 3 &&
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff
  ) {
    return { mime: "image/jpeg", ext: "jpg" };
  }
  // WebP: RIFF....WEBP
  if (
    buffer.length >= 12 &&
    buffer.toString("ascii", 0, 4) === "RIFF" &&
    buffer.toString("ascii", 8, 12) === "WEBP"
  ) {
    return { mime: "image/webp", ext: "webp" };
  }
  return null;
}

export async function POST(request: Request) {
  const ctx = await getAuthenticatedOwnerContext();
  if (!ctx.ok) return ctx.response;

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: "Invalid form upload" }, { status: 400 });
  }

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "No image file provided" }, { status: 400 });
  }
  if (file.size === 0 || file.size > MAX_BYTES) {
    return NextResponse.json(
      { error: "Logo must be smaller than 2 MB." },
      { status: 400 }
    );
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const detected = detectImageType(buffer);
  if (!detected) {
    return NextResponse.json(
      { error: "Only PNG, JPG, and WebP images are allowed." },
      { status: 400 }
    );
  }

  const objectPath = `${ctx.data.user.id}/logo-${Date.now()}.${detected.ext}`;
  const { error: uploadError } = await ctx.data.admin.storage
    .from("shop-logos")
    .upload(objectPath, buffer, {
      contentType: detected.mime,
      upsert: true,
    });

  if (uploadError) {
    return NextResponse.json(
      { error: "Failed to upload logo to storage." },
      { status: 500 }
    );
  }

  const {
    data: { publicUrl },
  } = ctx.data.admin.storage.from("shop-logos").getPublicUrl(objectPath);

  return NextResponse.json({ logoUrl: publicUrl });
}
