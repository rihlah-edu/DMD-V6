import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";

// GET /api/exams/[id] - Get exam with full details
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "غیر مجاز" }, { status: 401 });
    }

    const { id } = await params;

    const exam = await db.exam.findUnique({
      where: { id },
      include: {
        classes: {
          include: {
            class: {
              select: { id: true, name: true },
            },
          },
        },
        categories: true,
        examiners: {
          include: {
            user: { select: { id: true, name: true, phone: true, plainPassword: true } },
            classes: {
              include: {
                class: { select: { id: true, name: true } },
              },
            },
          },
        },
        results: {
          include: {
            student: { select: { id: true, name: true, fatherName: true } },
            marks: {
              include: {
                category: true,
              },
            },
          },
        },
        madrasa: { select: { id: true, name: true } },
      },
    });

    if (!exam) {
      return NextResponse.json({ error: "امتحان نہیں ملا" }, { status: 404 });
    }

    return NextResponse.json({ exam });
  } catch (error) {
    console.error("Exam GET error:", error);
    return NextResponse.json({ error: "امتحان لوڈ کرنے میں مسئلہ" }, { status: 500 });
  }
}

// PUT /api/exams/[id] - Update exam
export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "غیر مجاز" }, { status: 401 });
    }

    if (user.role !== "NAZIM" && user.role !== "ADMIN") {
      return NextResponse.json({ error: "صرف ناظم امتحان اپڈیٹ کر سکتے ہیں" }, { status: 403 });
    }

    const { id } = await params;
    const body = await req.json();
    const { title, date, totalMarks, isActive, examinerId, revoke } = body;

    // Handle examiner revocation
    if (examinerId && revoke) {
      const examiner = await db.examiner.findUnique({ where: { id: examinerId } });
      if (!examiner) {
        return NextResponse.json({ error: "ممتحن نہیں ملا" }, { status: 404 });
      }
      if (examiner.examId !== id) {
        return NextResponse.json({ error: "یہ ممتحن اس امتحان سے متعلق نہیں" }, { status: 400 });
      }
      await db.examiner.update({
        where: { id: examinerId },
        data: { isActive: false },
      });
      return NextResponse.json({ message: "رسائی ختم کر دی گئی" });
    }

    const existingExam = await db.exam.findUnique({ where: { id } });
    if (!existingExam) {
      return NextResponse.json({ error: "امتحان نہیں ملا" }, { status: 404 });
    }

    const exam = await db.exam.update({
      where: { id },
      data: {
        ...(title !== undefined && { title }),
        ...(date !== undefined && { date: new Date(date) }),
        ...(totalMarks !== undefined && { totalMarks }),
        ...(isActive !== undefined && { isActive }),
      },
      include: {
        classes: {
          include: { class: { select: { id: true, name: true } } },
        },
        categories: true,
      },
    });

    return NextResponse.json({ exam });
  } catch (error) {
    console.error("Exam PUT error:", error);
    return NextResponse.json({ error: "امتحان اپڈیٹ کرنے میں مسئلہ" }, { status: 500 });
  }
}

// DELETE /api/exams/[id] - Soft delete exam
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "غیر مجاز" }, { status: 401 });
    }

    if (user.role !== "NAZIM" && user.role !== "ADMIN") {
      return NextResponse.json({ error: "صرف ناظم امتحان حذف کر سکتے ہیں" }, { status: 403 });
    }

    const { id } = await params;

    const exam = await db.exam.findUnique({ where: { id } });
    if (!exam) {
      return NextResponse.json({ error: "امتحان نہیں ملا" }, { status: 404 });
    }

    await db.exam.update({
      where: { id },
      data: { isActive: false },
    });

    return NextResponse.json({ message: "امتحان غیر فعال کر دیا گیا" });
  } catch (error) {
    console.error("Exam DELETE error:", error);
    return NextResponse.json({ error: "امتحان حذف کرنے میں مسئلہ" }, { status: 500 });
  }
}
