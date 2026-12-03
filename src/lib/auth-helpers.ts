import { getServerSession } from "next-auth";
import { authOptions } from "./auth";
import { redirect } from "next/navigation";
import { user_role, user_status } from "@prisma/client";
import { db } from "./db";

// Get server session helper
export async function getServerAuthSession() {
  if (process.env.NODE_ENV === "development" && process.env.MOCK_USER_ROLE) {
    return {
      user: {
        id: process.env.MOCK_USER_ID,
        email: process.env.MOCK_USER_EMAIL,
        role: process.env.MOCK_USER_ROLE,
        status: "APPROVED",
        companyId: "demo-company-id"
      }
    } as any;
  }
  return await getServerSession(authOptions);
}

// Enforce authentication, role checking and status approval
export async function enforceAuth(allowedRoles?: user_role[]) {
  const session = await getServerAuthSession();

  if (!session?.user) {
    redirect("/auth/signin");
  }

  // Fetch dynamic fields from DB (including role, status, isArchived, image and team lead details)
  let teamLeadName: string | null = null;
  let image: string | null = null;
  let dbUser: any = null;
  try {
    dbUser = await db.user.findUnique({
      where: { id: session.user.id },
      select: {
        role: true,
        status: true,
        isArchived: true,
        companyId: true,
        image: true,
        bio: true,
        user: {
          select: { name: true }
        }
      }
    });
  } catch (err) {
    console.error("Failed to fetch dynamic user database values in enforceAuth:", err);
  }

  if (dbUser?.isArchived) {
    redirect(`/auth/signin?error=Callback`);
  }

  const effectiveRole: user_role = dbUser?.role || session.user.role;
  const effectiveStatus: user_status = dbUser?.status || session.user.status;

  // Enforce account approval check against live DB status
  if (effectiveStatus === "PENDING") {
    redirect("/pending");
  }

  if (effectiveStatus === "BLOCKED" || effectiveStatus === "REJECTED") {
    redirect(`/auth/signin?error=Callback`);
  }

  // Enforce role-based access control (RBAC) - Super Admin bypasses role restrictions
  if (allowedRoles && effectiveRole !== "SUPER_ADMIN" && !allowedRoles.includes(effectiveRole)) {
    redirect("/");
  }

  if (dbUser) {
    image = dbUser.image;
    if (dbUser.user) {
      teamLeadName = dbUser.user.name;
    }
    return {
      ...session.user,
      role: dbUser.role,
      status: dbUser.status,
      companyId: dbUser.companyId,
      image,
      bio: dbUser.bio || null,
      teamLeadName
    };
  }

  return {
    ...session.user,
    image,
    bio: null,
    teamLeadName
  };
}

// Generate companyId filter for multi-tenant isolation
export function getCompanyFilter(user: { role: user_role; companyId?: string | null }) {
  if (user.role === "SUPER_ADMIN") {
    // Super Admins bypass multi-tenant isolation
    return {};
  }

  if (!user.companyId) {
    return { companyId: "unassigned" };
  }

  return { companyId: user.companyId };
}

// Audit logging helper
export async function logAction({
  userId,
  userEmail,
  userRole,
  action,
  entity,
  entityId,
  oldValue,
  newValue,
  ipAddress = "127.0.0.1",
  country = "US"
}: {
  userId: string;
  userEmail: string;
  userRole: string;
  action: string;
  entity: string;
  entityId?: string;
  oldValue?: string;
  newValue?: string;
  ipAddress?: string;
  country?: string;
}) {
  try {
    await db.auditlog.create({
      data: {
        id: crypto.randomUUID(),
        userId,
        userEmail,
        userRole,
        action,
        entity,
        entityId,
        oldValue,
        newValue,
        ipAddress,
        country,
      }
    });
  } catch (error) {
    console.error("Failed to write audit log:", error);
  }
}
