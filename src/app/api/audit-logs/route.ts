import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";

// GET /api/audit-logs - Read audit logs
// Query params: madrasaId (required), studentId (optional), action (optional), limit (default 50)
export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "غیر مجاز" }, { status: 401 });
    }

    // Only ADMIN or NAZIM can view audit logs
    if (user.role !== "ADMIN" && user.role !== "NAZIM") {
      return NextResponse.json(
        { error: "آپ آڈٹ لاگز نہیں دیکھ سکتے" },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(req.url);
    const madrasaId = searchParams.get("madrasaId");
    const studentId = searchParams.get("studentId");
    const action = searchParams.get("action");
    const limitParam = searchParams.get("limit");
    const limit = limitParam ? parseInt(limitParam, 10) : 50;

    if (!madrasaId) {
      return NextResponse.json(
        { error: "مدرسے کی شناخت ضروری ہے" },
        { status: 400 }
      );
    }

    // Build the where clause
    // Since StudentAuditLog doesn't have madrasaId directly,
    // we filter by joining through Student
    const where: Record<string, unknown> = {
      student: {
        madrasaId,
      },
    };

    if (studentId) {
      where.studentId = studentId;
    }

    if (action) {
      where.action = action;
    }

    const auditLogs = await db.studentAuditLog.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: Math.min(limit, 200), // Cap at 200 max
    });

    return NextResponse.json({ auditLogs });
  } catch (error) {
    console.error("Audit logs GET error:", error);
    return NextResponse.json(
      { error: "آڈٹ لاگز لوڈ کرنے میں مسئلہ" },
      { status: 500 }
    );
  }
}
