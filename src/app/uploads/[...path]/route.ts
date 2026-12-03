import { NextRequest, NextResponse } from "next/server";
import { getServerAuthSession } from "@/lib/auth-helpers";
import fs from "fs";
import path from "path";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  try {
    const { path: pathSegments } = await params;
    if (!pathSegments || pathSegments.length === 0) {
      return new NextResponse("Not Found", { status: 404 });
    }

    const folder = pathSegments[0];
    if (folder === "telemetry" || folder === "attachments") {
      const session = await getServerAuthSession();
      if (!session?.user?.id) {
        return new NextResponse("Unauthorized", { status: 401 });
      }
    }

    const uploadsDir = path.resolve(process.cwd(), "public", "uploads");
    const filePath = path.resolve(uploadsDir, ...pathSegments);

    // Prevent path traversal outside public/uploads
    if (!filePath.startsWith(uploadsDir + path.sep)) {
      return new NextResponse("Forbidden", { status: 403 });
    }

    let fileBuffer: Buffer;
    try {
      fileBuffer = await fs.promises.readFile(filePath);
    } catch {
      return new NextResponse("File Not Found", { status: 404 });
    }

    const ext = path.extname(filePath).toLowerCase();

    let contentType = "application/octet-stream";
    let forceDownload = true;
    if (ext === ".png") { contentType = "image/png"; forceDownload = false; }
    else if (ext === ".jpg" || ext === ".jpeg") { contentType = "image/jpeg"; forceDownload = false; }
    else if (ext === ".webp") { contentType = "image/webp"; forceDownload = false; }
    else if (ext === ".gif") { contentType = "image/gif"; forceDownload = false; }
    else if (ext === ".pdf") { contentType = "application/pdf"; forceDownload = true; }

    return new NextResponse(new Uint8Array(fileBuffer), {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "X-Content-Type-Options": "nosniff",
        ...(forceDownload ? { "Content-Disposition": `attachment; filename="${path.basename(filePath)}"` } : {}),
        "Cache-Control": "private, max-age=3600"
      }
    });
  } catch (error: any) {
    console.error("Error serving uploaded asset:", error);
    return new NextResponse("Internal Error", { status: 500 });
  }
}
