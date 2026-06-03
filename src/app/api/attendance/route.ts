import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";

// GET /api/attendance - Get attendance
export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "غیر مجاز - پہلے لاگ ان کریں" }, { status: 401 });
    }

    const studentId = req.nextUrl.searchParams.get("studentId");
    const classId = req.nextUrl.searchParams.get("classId");
    const date = req.nextUrl.searchParams.get("date");
    const from = req.nextUrl.searchParams.get("from");
    const to = req.nextUrl.searchParams.get("to");
    const madrasaId = req.nextUrl.searchParams.get("madrasaId");

    const where: any = {};

    if (studentId) where.studentId = studentId;
    if (classId) where.classId = classId;

    if (date) {
      const dateObj = new Date(date);
      where.date = {
        gte: new Date(dateObj.getFullYear(), dateObj.getMonth(), dateObj.getDate()),
        lt: new Date(dateObj.getFullYear(), dateObj.getMonth(), dateObj.getDate() + 1),
      };
    } else if (from && to) {
      where.date = { gte: new Date(from), lte: new Date(to) };
    } else if (from) {
      where.date = { gte: new Date(from) };
    } else if (to) {
      where.date = { lte: new Date(to) };
    }

    if (madrasaId && !studentId) {
      where.student = { madrasaId };
    }

    // If USTAD, only show their class entries
    if (user.role === "USTAD") {
      const teacherClasses = await db.classTeacher.findMany({
        where: { teacherId: user.id },
        select: { classId: true },
      });
      const classIds = teacherClasses.map((tc) => tc.classId);
      if (classId) {
        where.classId = classIds.includes(classId) ? classId : "NONE";
      } else {
        where.classId = { in: classIds };
      }
    }

    const records = await db.attendance.findMany({
      where,
      include: {
        student: { select: { id: true, name: true, fatherName: true } },
        class: { select: { id: true, name: true } },
      },
      orderBy: { date: "desc" },
    });

    return NextResponse.json({ records });
  } catch (error) {
    console.error("Attendance GET error:", error);
    return NextResponse.json({ error: "حاضری لوڈ کرنے میں مسئلہ" }, { status: 500 });
  }
}

// POST /api/attendance - Mark attendance
export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "غیر مجاز - پہلے لاگ ان کریں" }, { status: 401 });
    }

    if (user.role !== "USTAD" && user.role !== "NAZIM" && user.role !== "ADMIN") {
      return NextResponse.json({ error: "آپ حاضری نہیں لگا سکتے" }, { status: 403 });
    }

    const body = await req.json();
    const records: Array<{
      studentId: string;
      date: string;
      status: string;
      markedBy: string;
      classId: string;
    }> = body.records || body;

    if (!Array.isArray(records) || records.length === 0) {
      return NextResponse.json({ error: "حاضری کے ریکارڈز ضروری ہیں" }, { status: 400 });
    }

    const results = [];

    for (const record of records) {
      const { studentId, date, status, markedBy, classId } = record;

      if (!studentId || !date || !status || !classId) {
        continue;
      }

      const dateObj = new Date(date);

      try {
        const result = await db.attendance.upsert({
          where: {
            studentId_date: { studentId, date: dateObj },
          },
          create: {
            studentId,
            date: dateObj,
            status,
            markedBy,
            classId,
          },
          update: {
            status,
            markedBy,
            classId,
          },
        });
        results.push(result);
      } catch (e) {
        console.error("Attendance upsert error for student:", studentId, e);
      }
    }

    return NextResponse.json({ records: results, count: results.length });
  } catch (error) {
    console.error("Attendance POST error:", error);
    return NextResponse.json({ error: "حاضری محفوظ کرنے میں مسئلہ" }, { status: 500 });
  }
}
