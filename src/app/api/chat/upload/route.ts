import { NextResponse } from "next/server";
import { getServerAuthSession } from "@/lib/auth-helpers";
import crypto from "crypto";
import fs from "fs";
import path from "path";

export const dynamic = "force-dynamic";

function matchesMagicBytes(ext: string, buf: Buffer): boolean {
  if (buf.length < 4) return false;
  if (ext === ".png") return buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
  if (ext === ".jpg" || ext === ".jpeg") return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  if (ext === ".gif") return buf.subarray(0, 4).toString("ascii") === "GIF8";
  if (ext === ".webp") return buf.length >= 12 && buf.subarray(0, 4).toString("ascii") === "RIFF" && buf.subarray(8, 12).toString("ascii") === "WEBP";
  if (ext === ".pdf") return buf.subarray(0, 4).toString("ascii") === "%PDF";
  if (ext === ".zip") return buf[0] === 0x50 && buf[1] === 0x4b;
  return true;
}

export async function POST(req: Request) {
  const session = await getServerAuthSession();
  
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const formData = await req.formData();
    const file = formData.get("file") as File | null;

    if (!file) {
      return NextResponse.json({ error: "No file uploaded." }, { status: 400 });
    }

    // Validate file extension allowlist
    const ext = path.extname(file.name).toLowerCase();
    const ALLOWED_EXTENSIONS = [
      ".png", ".jpg", ".jpeg", ".gif", ".webp",
      ".pdf", ".doc", ".docx", ".xls", ".xlsx", ".ppt", ".pptx", ".txt", ".csv",
      ".mp4", ".webm", ".mp3", ".wav",
      ".zip", ".rar", ".7z"
    ];

    if (!ext || !ALLOWED_EXTENSIONS.includes(ext)) {
      return NextResponse.json({ 
        error: `File type "${ext || "unknown"}" is not permitted. Allowed types: images, documents, audio, video, archives.` 
      }, { status: 400 });
    }

    // Limit to 50MB
    const maxBytes = 50 * 1024 * 1024;
    if (file.size > maxBytes) {
      return NextResponse.json({ error: "File size exceeds the 50MB limit." }, { status: 400 });
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    if (!matchesMagicBytes(ext, buffer)) {
      return NextResponse.json({ error: "File contents do not match its extension." }, { status: 400 });
    }

    // Create attachments upload directory
    const uploadDir = path.join(process.cwd(), "public", "uploads", "attachments");
    await fs.promises.mkdir(uploadDir, { recursive: true });

    const uniqueFileName = `${crypto.randomUUID()}${ext}`;
    const filePath = path.join(uploadDir, uniqueFileName);

    await fs.promises.writeFile(filePath, buffer);

    const fileUrl = `/uploads/attachments/${uniqueFileName}`;

    return NextResponse.json({
      success: true,
      fileUrl,
      fileName: file.name,
      fileSize: file.size
    });
  } catch (error: any) {
    console.error("File upload error:", error);
    return NextResponse.json({ error: "Failed to process file upload." }, { status: 500 });
  }
}
