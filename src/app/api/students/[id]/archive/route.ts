import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";

/**
 * Helper: Format duration between two dates in Urdu
 * e.g., "2 سال 3 ماہ" or "5 ماہ 12 دن"
 */
function formatDurationUrdu(from: Date, to: Date): string {
  let years = to.getFullYear() - from.getFullYear();
  let months = to.getMonth() - from.getMonth();
  let days = to.getDate() - from.getDate();

  if (days < 0) {
    months -= 1;
    const prevMonth = new Date(to.getFullYear(), to.getMonth(), 0);
    days += prevMonth.getDate();
  }

  if (months < 0) {
    years -= 1;
    months += 12;
  }

  const parts: string[] = [];
  if (years > 0) parts.push(`${years} سال`);
  if (months > 0) parts.push(`${months} ماہ`);
  if (days > 0) parts.push(`${days} دن`);

  return parts.length > 0 ? parts.join(" ") : "0 دن";
}

// POST /api/students/[id]/archive - Deactivate/Archive a student
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "غیر مجاز" }, { status: 401 });
    }

    // Only ADMIN or NAZIM can archive students
    if (user.role !== "ADMIN" && user.role !== "NAZIM") {
      return NextResponse.json(
        { error: "صرف ایڈمن یا ناظم طالب علم آرکائیو کر سکتا ہے" },
        { status: 403 }
      );
    }

    const { id } = await params;

    // Find the student
    const student = await db.student.findUnique({
      where: { id },
      include: {
        currentClass: { select: { name: true } },
      },
    });

    if (!student) {
      return NextResponse.json(
        { error: "طالب علم نہیں ملا" },
        { status: 404 }
      );
    }

    if (!student.isActive) {
      return NextResponse.json(
        { error: "طالب علم پہلے ہی غیر فعال ہے" },
        { status: 400 }
      );
    }

    const now = new Date();

    // ── Step 1: Generate Student Summary ──

    // Total attendance percentage
    const totalAttendance = await db.attendance.count({
      where: { studentId: id },
    });
    const presentAttendance = await db.attendance.count({
      where: { studentId: id, status: "PRESENT" },
    });
    const attendancePercent =
      totalAttendance > 0
        ? Math.round((presentAttendance / totalAttendance) * 10000) / 100
        : 0;

    // Total sabaq entries (diary entries where sabaqSurahId is not null)
    const totalSabaqEntries = await db.diary.count({
      where: { studentId: id, sabaqSurahId: { not: null } },
    });

    // Total sabqi entries (diary entries where sabqiDelivered is true)
    const totalSabqiEntries = await db.diary.count({
      where: { studentId: id, sabqiDelivered: true },
    });

    // Total manzil entries across all diaries
    const totalManzilEntries = await db.manzilEntry.count({
      where: { diary: { studentId: id } },
    });

    // Important notes: latest 5 non-empty notes from diary entries
    const notesDiaries = await db.diary.findMany({
      where: { studentId: id, note: { not: null, not: "" } },
      select: { note: true },
      orderBy: { date: "desc" },
      take: 5,
    });
    const importantNotes = notesDiaries
      .map((d) => d.note)
      .filter(Boolean)
      .join(" | ");

    // Student active duration
    const studentActiveDuration = formatDurationUrdu(
      student.admissionDate,
      now
    );

    // Last academic record: use student's field or compute from latest diary
    let lastAcademicRecord = student.lastAcademicRecord;
    if (!lastAcademicRecord) {
      const latestDiary = await db.diary.findFirst({
        where: { studentId: id, sabaqSurahId: { not: null } },
        orderBy: { date: "desc" },
        include: { manzilEntries: true },
      });
      if (latestDiary) {
        const parts: string[] = [];
        if (latestDiary.sabaqSurahId) {
          const surah = await db.surah.findUnique({
            where: { id: latestDiary.sabaqSurahId },
          });
          if (surah) {
            parts.push(
              `سبق: ${surah.nameUrdu} ${latestDiary.sabaqAyatFrom}-${latestDiary.sabaqAyatTo}`
            );
          }
        }
        if (latestDiary.sabqiDelivered) {
          parts.push("سبقی: پیش");
        }
        if (latestDiary.manzilEntries.length > 0) {
          parts.push(`منزل: ${latestDiary.manzilEntries.length} پارے`);
        }
        lastAcademicRecord = parts.join("، ") || null;
      }
    }

    const annualResult = student.annualResult;

    // ── Step 2: Save the StudentSummary record (upsert since studentId is unique) ──
    const summary = await db.studentSummary.upsert({
      where: { studentId: id },
      update: {
        studentName: student.name,
        fatherName: student.fatherName,
        rollNumber: student.rollNumber,
        admissionDate: student.admissionDate,
        exitDate: now,
        lastClass: student.currentClass.name,
        lastAcademicRecord,
        annualResult,
        totalAttendancePercent: attendancePercent,
        totalSabaqEntries,
        totalSabqiEntries,
        totalManzilEntries,
        importantNotes: importantNotes || null,
        studentActiveDuration,
        archiveDate: now,
      },
      create: {
        studentId: id,
        studentName: student.name,
        fatherName: student.fatherName,
        rollNumber: student.rollNumber,
        admissionDate: student.admissionDate,
        exitDate: now,
        lastClass: student.currentClass.name,
        lastAcademicRecord,
        annualResult,
        totalAttendancePercent: attendancePercent,
        totalSabaqEntries,
        totalSabqiEntries,
        totalManzilEntries,
        importantNotes: importantNotes || null,
        studentActiveDuration,
        archiveDate: now,
      },
    });

    // ── Step 3: Update Student ──
    await db.student.update({
      where: { id },
      data: {
        isActive: false,
        exitDate: now,
        lastAcademicRecord,
        annualResult,
      },
    });

    // ── Step 4: Delete operational records ──
    // Delete all Diary entries (cascades to ManzilEntry)
    await db.diary.deleteMany({ where: { studentId: id } });

    // Delete all Attendance records
    await db.attendance.deleteMany({ where: { studentId: id } });

    // Delete all ClassHistory records
    await db.classHistory.deleteMany({ where: { studentId: id } });

    // KEEP: Student record, StudentSummary, Exam Results (Result + ResultMark), ParentStudent links

    // ── Step 5: Create Audit Log ──
    const auditLog = await db.studentAuditLog.create({
      data: {
        studentId: id,
        adminId: user.id,
        adminName: user.name,
        studentName: student.name,
        previousStatus: "ACTIVE",
        newStatus: "INACTIVE",
        action: "DEACTIVATE",
      },
    });

    return NextResponse.json({
      message: "طالب علم کامیابی سے آرکائیو کر دیا گیا",
      summary,
      auditLog,
    });
  } catch (error) {
    console.error("Student archive error:", error);
    return NextResponse.json(
      { error: "طالب علم آرکائیو کرنے میں مسئلہ" },
      { status: 500 }
    );
  }
}
