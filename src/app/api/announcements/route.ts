import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";

// GET /api/announcements - Get announcements
export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "غیر مجاز - پہلے لاگ ان کریں" }, { status: 401 });
    }

    const madrasaId = req.nextUrl.searchParams.get("madrasaId");
    const role = req.nextUrl.searchParams.get("role"); // PARENT or USTAD
    const userId = req.nextUrl.searchParams.get("userId"); // for individual targeting
    const showAll = req.nextUrl.searchParams.get("showAll"); // for NAZIM management view

    if (!madrasaId) {
      return NextResponse.json({ error: "madrasaId ضروری ہے" }, { status: 400 });
    }

    const now = new Date();

    // Build the where clause
    // If showAll=true and user is NAZIM/ADMIN, return all announcements (including inactive/expired)
    const isManagementView = showAll === "true" && (user.role === "NAZIM" || user.role === "ADMIN");
    const where: any = {
      madrasaId,
    };

    if (!isManagementView) {
      where.isActive = true;
      // Auto-expiry: if no expiryDate set, expire 1 week after creation
      const oneWeekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      where.OR = [
        { expiryDate: null, createdAt: { gt: oneWeekAgo } }, // No expiry → valid for 1 week
        { expiryDate: { gt: now } }, // Has explicit expiry → still valid
      ];
    }

    if (userId && role) {
      // User-specific: return group announcements for their role
      // AND individual announcements targeted to them
      where.OR = [
        // Group announcements matching their role
        {
          targetType: "GROUP",
          targetRole: role,
        },
        // Individual announcements targeted to this user
        {
          targetType: "INDIVIDUAL",
          targetUserId: userId,
        },
      ];
    } else if (role) {
      // Role-only filter: group announcements for that role
      where.targetRole = role;
      where.targetType = "GROUP";
    }

    const announcements = await db.announcement.findMany({
      where,
      include: {
        creator: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ announcements });
  } catch (error) {
    console.error("Announcements GET error:", error);
    return NextResponse.json({ error: "اعلانات لوڈ کرنے میں مسئلہ" }, { status: 500 });
  }
}

// POST /api/announcements - Create announcement
export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "غیر مجاز - پہلے لاگ ان کریں" }, { status: 401 });
    }

    if (user.role !== "NAZIM" && user.role !== "ADMIN") {
      return NextResponse.json({ error: "صرف ناظم اعلان شامل کر سکتے ہیں" }, { status: 403 });
    }

    const body = await req.json();
    const { madrasaId, title, content, expiryDate, targetRole, targetType, targetUserId } = body;

    if (!madrasaId || !title || !content || !targetRole || !targetType) {
      return NextResponse.json(
        { error: "مدرسہ ID، عنوان، مواد، ہدف کردار اور ہدف قسم ضروری ہیں" },
        { status: 400 }
      );
    }

    if (targetRole !== "PARENT" && targetRole !== "USTAD") {
      return NextResponse.json(
        { error: "ہدف کردار صرف PARENT یا USTAD ہو سکتا ہے" },
        { status: 400 }
      );
    }

    if (targetType !== "INDIVIDUAL" && targetType !== "GROUP") {
      return NextResponse.json(
        { error: "ہدف قسم صرف INDIVIDUAL یا GROUP ہو سکتی ہے" },
        { status: 400 }
      );
    }

    if (targetType === "INDIVIDUAL" && !targetUserId) {
      return NextResponse.json(
        { error: "انفرادی اعلان کے لیے targetUserId ضروری ہے" },
        { status: 400 }
      );
    }

    const announcement = await db.announcement.create({
      data: {
        madrasaId,
        title,
        content,
        expiryDate: expiryDate ? new Date(expiryDate) : null,
        targetRole,
        targetType,
        targetUserId: targetType === "INDIVIDUAL" ? targetUserId : null,
        createdBy: user.id,
      },
      include: {
        creator: { select: { id: true, name: true } },
      },
    });

    return NextResponse.json({ announcement }, { status: 201 });
  } catch (error) {
    console.error("Announcement POST error:", error);
    return NextResponse.json({ error: "اعلان شامل کرنے میں مسئلہ" }, { status: 500 });
  }
}

// PUT /api/announcements - Deactivate announcement
export async function PUT(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "غیر مجاز - پہلے لاگ ان کریں" }, { status: 401 });
    }

    if (user.role !== "NAZIM" && user.role !== "ADMIN") {
      return NextResponse.json({ error: "صرف ناظم اعلان غیر فعال کر سکتے ہیں" }, { status: 403 });
    }

    const body = await req.json();
    const { id, isActive } = body;

    if (!id) {
      return NextResponse.json({ error: "اعلان ID ضروری ہے" }, { status: 400 });
    }

    const existing = await db.announcement.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "اعلان نہیں ملا" }, { status: 404 });
    }

    const announcement = await db.announcement.update({
      where: { id },
      data: { isActive: isActive !== undefined ? isActive : false },
      include: {
        creator: { select: { id: true, name: true } },
      },
    });

    return NextResponse.json({ announcement });
  } catch (error) {
    console.error("Announcement PUT error:", error);
    return NextResponse.json({ error: "اعلان اپڈیٹ کرنے میں مسئلہ" }, { status: 500 });
  }
}

// DELETE /api/announcements - Hard delete announcement
export async function DELETE(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "غیر مجاز - پہلے لاگ ان کریں" }, { status: 401 });
    }

    if (user.role !== "NAZIM" && user.role !== "ADMIN") {
      return NextResponse.json({ error: "صرف ناظم اعلان حذف کر سکتے ہیں" }, { status: 403 });
    }

    const body = await req.json();
    const { id } = body;

    if (!id) {
      return NextResponse.json({ error: "اعلان ID ضروری ہے" }, { status: 400 });
    }

    const existing = await db.announcement.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "اعلان نہیں ملا" }, { status: 404 });
    }

    await db.announcement.delete({ where: { id } });

    return NextResponse.json({ message: "اعلان حذف ہو گیا" });
  } catch (error) {
    console.error("Announcement DELETE error:", error);
    return NextResponse.json({ error: "اعلان حذف کرنے میں مسئلہ" }, { status: 500 });
  }
}
