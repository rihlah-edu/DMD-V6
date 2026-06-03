import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";

// GET /api/results - Get results
export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "غیر مجاز - پہلے لاگ ان کریں" }, { status: 401 });
    }

    const examId = req.nextUrl.searchParams.get("examId");
    const studentId = req.nextUrl.searchParams.get("studentId");
    const classId = req.nextUrl.searchParams.get("classId");

    const where: any = {};
    if (examId) where.examId = examId;
    if (studentId) where.studentId = studentId;

    // Filter by classId through student
    if (classId) {
      where.student = { currentClassId: classId };
    }

    const results = await db.result.findMany({
      where,
      include: {
        exam: { select: { id: true, title: true, totalMarks: true, date: true } },
        student: { select: { id: true, name: true, fatherName: true, currentClassId: true } },
        marks: {
          include: {
            category: { select: { id: true, name: true, totalMarks: true } },
          },
        },
      },
      orderBy: { totalObtained: "desc" },
    });

    return NextResponse.json({ results });
  } catch (error) {
    console.error("Results GET error:", error);
    return NextResponse.json({ error: "نتائج لوڈ کرنے میں مسئلہ" }, { status: 500 });
  }
}

// POST /api/results - Enter results
export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "غیر مجاز - پہلے لاگ ان کریں" }, { status: 401 });
    }

    if (user.role !== "NAZIM" && user.role !== "ADMIN" && user.role !== "MUMTAHIN") {
      return NextResponse.json({ error: "آپ نتائج داخل نہیں کر سکتے" }, { status: 403 });
    }

    const body = await req.json();
    const { examId, studentId, marks, examinerNote } = body;

    if (!examId || !studentId || !marks || !Array.isArray(marks)) {
      return NextResponse.json(
        { error: "امتحان ID، طالب علم ID اور نمبر ضروری ہیں" },
        { status: 400 }
      );
    }

    // Verify exam exists
    const exam = await db.exam.findUnique({
      where: { id: examId },
      include: { categories: true },
    });
    if (!exam) {
      return NextResponse.json({ error: "امتحان نہیں ملا" }, { status: 404 });
    }

    // If MUMTAHIN, verify they have access to this exam
    if (user.role === "MUMTAHIN") {
      const examiner = await db.examiner.findFirst({
        where: {
          examId,
          userId: user.id,
          isActive: true,
          expiresAt: { gt: new Date() },
        },
      });
      if (!examiner) {
        return NextResponse.json({ error: "آپ کی رسائی ختم ہو چکی ہے یا یہ امتحان آپ کو تفویض نہیں" }, { status: 403 });
      }

      // Verify student belongs to an assigned class
      if (studentId) {
        const student = await db.student.findUnique({ where: { id: studentId } });
        if (student) {
          const assignedClassIds = await db.examinerClass.findMany({
            where: { examinerId: examiner.id },
            select: { classId: true },
          });
          const assignedIds = assignedClassIds.map((ac) => ac.classId);
          if (!assignedIds.includes(student.currentClassId)) {
            return NextResponse.json({ error: "یہ طالب علم آپ کی تفویض جماعت میں نہیں" }, { status: 403 });
          }
        }
      }
    }

    // Auto-calculate totalObtained
    const totalObtained = marks.reduce((sum: number, m: any) => sum + (m.obtained || 0), 0);

    // Create or update result (upsert on examId + studentId)
    const result = await db.result.upsert({
      where: {
        examId_studentId: { examId, studentId },
      },
      create: {
        examId,
        studentId,
        totalObtained,
        examinerNote: examinerNote || null,
      },
      update: {
        totalObtained,
        examinerNote: examinerNote || null,
      },
    });

    // Delete existing marks and recreate
    await db.resultMark.deleteMany({ where: { resultId: result.id } });

    if (marks.length > 0) {
      await db.resultMark.createMany({
        data: marks.map((m: any) => ({
          resultId: result.id,
          categoryId: m.categoryId,
          obtained: m.obtained || 0,
        })),
      });
    }

    // Refetch with marks
    const fullResult = await db.result.findUnique({
      where: { id: result.id },
      include: {
        student: { select: { id: true, name: true } },
        marks: {
          include: {
            category: { select: { id: true, name: true, totalMarks: true } },
          },
        },
      },
    });

    return NextResponse.json({ result: fullResult });
  } catch (error) {
    console.error("Result POST error:", error);
    return NextResponse.json({ error: "نتائج محفوظ کرنے میں مسئلہ" }, { status: 500 });
  }
}
