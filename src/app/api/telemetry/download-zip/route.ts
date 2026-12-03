import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getServerAuthSession } from "@/lib/auth-helpers";
import fs from "fs";
import path from "path";
import JSZip from "jszip";

export async function GET(req: NextRequest) {
  try {
    const session = await getServerAuthSession();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized access. Please sign in." }, { status: 401 });
    }
    const currentUser = session.user;
    const isAdminOrIT = ["SUPER_ADMIN", "COMPANY_OWNER", "IT_DEPARTMENT"].includes(currentUser.role);
    const { searchParams } = new URL(req.url);
    const uploadsRoot = path.resolve(process.cwd(), "public", "uploads");

    const isAllStaff7Days = searchParams.get("allStaff7Days") === "true";

    if (isAllStaff7Days) {
      if (!isAdminOrIT) {
        return NextResponse.json({ error: "Forbidden: Admin or IT role required." }, { status: 403 });
      }
      if (currentUser.role !== "SUPER_ADMIN" && !currentUser.companyId) {
        return NextResponse.json({ error: "Forbidden: Company context missing." }, { status: 403 });
      }

      const sevenDaysAgo = new Date();
      sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

      const companyUserFilter: any = currentUser.role !== "SUPER_ADMIN"
        ? { user: { companyId: currentUser.companyId } }
        : {};

      const snapshots = await db.screensnapshot.findMany({
        where: {
          capturedAt: { gte: sevenDaysAgo },
          ...companyUserFilter
        },
        include: {
          user: {
            select: { name: true, email: true }
          }
        },
        orderBy: { capturedAt: "asc" }
      });

      if (snapshots.length === 0) {
        return NextResponse.json({ error: "No staff screenshots found in the past 7 days." }, { status: 404 });
      }

      const zip = new JSZip();
      let addedCount = 0;

      for (const snap of snapshots) {
        if (snap.imageUrl) {
          const relativeUrl = snap.imageUrl.startsWith("/") ? snap.imageUrl.slice(1) : snap.imageUrl;
          const filePath = path.resolve(process.cwd(), "public", relativeUrl);
          if (!filePath.startsWith(uploadsRoot + path.sep)) continue;

          if (fs.existsSync(filePath)) {
            const fileData = fs.readFileSync(filePath);
            const userFolderName = (snap.user?.name || snap.user?.email.split("@")[0] || "User").replace(/[^a-zA-Z0-9_-]/g, "_");
            const dateFolderStr = new Date(snap.capturedAt).toISOString().split("T")[0];
            const timeStr = new Date(snap.capturedAt).toISOString().split("T")[1].replace(/:/g, "-").split(".")[0];
            const fileName = `${userFolderName}/${dateFolderStr}/snap_${timeStr}_${snap.isIdle ? "IDLE" : "ACTIVE"}.webp`;
            zip.file(fileName, fileData);
            addedCount++;
          }
        }
      }

      if (addedCount === 0) {
        return NextResponse.json({ error: "No screenshot files found on server disk." }, { status: 404 });
      }

      const zipBuffer = await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" });
      const dateStr = new Date().toISOString().split("T")[0];

      return new NextResponse(zipBuffer as any, {
        status: 200,
        headers: {
          "Content-Type": "application/zip",
          "Content-Disposition": `attachment; filename="ALL_STAFF_7DAY_FULL_BACKUP_${dateStr}.zip"`,
          "Content-Length": zipBuffer.length.toString()
        }
      });
    }

    const userId = searchParams.get("userId");
    const dateStr = searchParams.get("dateStr") || new Date().toISOString().split("T")[0];

    if (!userId) {
      return NextResponse.json({ error: "userId parameter is required." }, { status: 400 });
    }

    // Verify target user belongs to company
    const targetUser = await db.user.findUnique({
      where: { id: userId },
      select: { id: true, name: true, email: true, companyId: true }
    });

    if (!targetUser) {
      return NextResponse.json({ error: "User not found." }, { status: 404 });
    }

    if (!isAdminOrIT && userId !== currentUser.id) {
      return NextResponse.json({ error: "Forbidden: You can only download your own snapshots." }, { status: 403 });
    }

    if (currentUser.role !== "SUPER_ADMIN" && (!currentUser.companyId || targetUser.companyId !== currentUser.companyId)) {
      return NextResponse.json({ error: "Unauthorized access to user snapshots." }, { status: 403 });
    }

    const isAll7Days = searchParams.get("all7days") === "true";

    let whereClause: any = { userId };
    if (isAll7Days) {
      const sevenDaysAgo = new Date();
      sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
      whereClause.capturedAt = { gte: sevenDaysAgo };
    } else {
      const startOfDay = new Date(`${dateStr}T00:00:00.000Z`);
      const endOfDay = new Date(`${dateStr}T23:59:59.999Z`);
      whereClause.capturedAt = { gte: startOfDay, lte: endOfDay };
    }

    const snapshots = await db.screensnapshot.findMany({
      where: whereClause,
      orderBy: {
        capturedAt: "asc"
      }
    });

    if (snapshots.length === 0) {
      return NextResponse.json({ error: "No screenshots found for this user." }, { status: 404 });
    }

    const zip = new JSZip();
    const folderName = `${targetUser.name || targetUser.email.split("@")[0]}_${dateStr}`;
    const imgFolder = zip.folder(folderName);

    let addedCount = 0;
    for (const snap of snapshots) {
      if (snap.imageUrl) {
        const relativeUrl = snap.imageUrl.startsWith("/") ? snap.imageUrl.slice(1) : snap.imageUrl;
        const filePath = path.resolve(process.cwd(), "public", relativeUrl);
        if (!filePath.startsWith(uploadsRoot + path.sep)) continue;

        if (fs.existsSync(filePath)) {
          const fileData = fs.readFileSync(filePath);
          const dateFolderStr = new Date(snap.capturedAt).toISOString().split("T")[0];
          const timeStr = new Date(snap.capturedAt).toISOString().split("T")[1].replace(/:/g, "-").split(".")[0];
          const fileName = `${dateFolderStr}/snap_${timeStr}_${snap.isIdle ? "IDLE" : "ACTIVE"}.webp`;
          imgFolder?.file(fileName, fileData);
          addedCount++;
        }
      }
    }

    if (addedCount === 0) {
      return NextResponse.json({ error: "Screenshot files missing on server." }, { status: 404 });
    }

    const zipBuffer = await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" });
    const cleanUserName = (targetUser.name || targetUser.email.split("@")[0]).replace(/[^a-zA-Z0-9_-]/g, "_");
    const zipFilename = isAll7Days ? `Screenshots_${cleanUserName}_FULL_7DAY_BACKUP.zip` : `Screenshots_${cleanUserName}_${dateStr}.zip`;

    return new NextResponse(zipBuffer as any, {
      status: 200,
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="${zipFilename}"`,
        "Content-Length": zipBuffer.length.toString()
      }
    });
  } catch (error: any) {
    console.error("API /api/telemetry/download-zip error:", error);
    return NextResponse.json({ error: error.message || "Failed to generate screenshot ZIP archive." }, { status: 500 });
  }
}
