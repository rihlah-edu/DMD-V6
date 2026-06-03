import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";

// GET /api/diary/last-entries?classId=xxx
// Returns each student's most recent diary entry in a class
export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "غیر مجاز" }, { status: 401 });
    }

    const classId = req.nextUrl.searchParams.get("classId");
    if (!classId) {
      return NextResponse.json({ error: "classId ضروری ہے" }, { status: 400 });
    }

    // If USTAD, verify they have access to this class
    if (user.role === "USTAD") {
      const teacherClass = await db.classTeacher.findFirst({
        where: { teacherId: user.id, classId },
      });
      if (!teacherClass) {
        return NextResponse.json({ error: "آپ کی اس کلاس تک رسائی نہیں" }, { status: 403 });
      }
    }

    // Get all active students in the class
    const students = await db.student.findMany({
      where: { currentClassId: classId, isActive: true },
      select: { id: true },
    });

    const studentIds = students.map((s) => s.id);

    if (studentIds.length === 0) {
      return NextResponse.json({ lastEntries: {} });
    }

    // For each student, find their most recent diary entry
    const lastEntries: Record<string, {
      sabaqSurahId: number | null;
      sabaqAyatFrom: number | null;
      sabaqAyatTo: number | null;
      sabaqQuality: string | null;
      date: string;
    }> = {};

    // Use a raw approach: get the latest entry per student
    for (const sid of studentIds) {
      const latest = await db.diary.findFirst({
        where: { studentId: sid },
        orderBy: { date: "desc" },
        select: {
          sabaqSurahId: true,
          sabaqAyatFrom: true,
          sabaqAyatTo: true,
          sabaqQuality: true,
          date: true,
        },
      });

      if (latest) {
        lastEntries[sid] = {
          sabaqSurahId: latest.sabaqSurahId,
          sabaqAyatFrom: latest.sabaqAyatFrom,
          sabaqAyatTo: latest.sabaqAyatTo,
          sabaqQuality: latest.sabaqQuality,
          date: latest.date.toISOString(),
        };
      }
    }

    return NextResponse.json({ lastEntries });
  } catch (error) {
    console.error("Last entries error:", error);
    return NextResponse.json({ error: "لوڈ کرنے میں مسئلہ" }, { status: 500 });
  }
}
