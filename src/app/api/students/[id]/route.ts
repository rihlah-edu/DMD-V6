import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";

// GET /api/students/[id] - Get single student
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

    const student = await db.student.findUnique({
      where: { id },
      include: {
        currentClass: {
          include: {
            teachers: {
              include: { teacher: { select: { id: true, name: true } } },
            },
          },
        },
        classHistory: {
          include: { class: { select: { id: true, name: true } } },
          orderBy: { fromDate: "desc" },
        },
        parentLinks: {
          include: { parent: { select: { id: true, name: true, phone: true } } },
        },
        summary: true,
      },
    });

    if (!student) {
      return NextResponse.json({ error: "طالب علم نہیں ملا" }, { status: 404 });
    }

    return NextResponse.json({ student });
  } catch (error) {
    console.error("Student GET error:", error);
    return NextResponse.json({ error: "طالب علم لوڈ کرنے میں مسئلہ" }, { status: 500 });
  }
}

// PUT /api/students/[id] - Update student
export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "غیر مجاز" }, { status: 401 });
    }

    if (user.role !== "NAZIM" && user.role !== "ADMIN" && user.role !== "USTAD") {
      return NextResponse.json({ error: "آپ طالب علم اپڈیٹ نہیں کر سکتے" }, { status: 403 });
    }

    const { id } = await params;
    const body = await req.json();
    const {
      name,
      fatherName,
      dateOfBirth,
      admissionDate,
      fatherWhatsapp,
      homeAddress,
      currentClassId,
      feeDiscount,
    } = body;

    const existingStudent = await db.student.findUnique({ where: { id } });
    if (!existingStudent) {
      return NextResponse.json({ error: "طالب علم نہیں ملا" }, { status: 404 });
    }

    // If currentClassId changed, create ClassHistory entry
    if (currentClassId && currentClassId !== existingStudent.currentClassId) {
      // Close the current ClassHistory entry
      await db.classHistory.updateMany({
        where: {
          studentId: id,
          toDate: null,
        },
        data: { toDate: new Date() },
      });

      // Create new ClassHistory entry
      await db.classHistory.create({
        data: {
          studentId: id,
          classId: currentClassId,
          fromDate: new Date(),
        },
      });
    }

    const student = await db.student.update({
      where: { id },
      data: {
        ...(name !== undefined && { name }),
        ...(fatherName !== undefined && { fatherName }),
        ...(dateOfBirth !== undefined && { dateOfBirth: dateOfBirth ? new Date(dateOfBirth) : null }),
        ...(admissionDate !== undefined && { admissionDate: admissionDate ? new Date(admissionDate) : undefined }),
        ...(fatherWhatsapp !== undefined && { fatherWhatsapp }),
        ...(homeAddress !== undefined && { homeAddress }),
        ...(currentClassId !== undefined && { currentClassId }),
        ...(feeDiscount !== undefined && { feeDiscount: Number(feeDiscount) || 0 }),
      },
      include: {
        currentClass: { select: { id: true, name: true } },
      },
    });

    return NextResponse.json({ student });
  } catch (error) {
    console.error("Student PUT error:", error);
    return NextResponse.json({ error: "طالب علم اپڈیٹ کرنے میں مسئلہ" }, { status: 500 });
  }
}

// DELETE /api/students/[id] - Soft delete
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
      return NextResponse.json({ error: "صرف ناظم طالب علم حذف کر سکتے ہیں" }, { status: 403 });
    }

    const { id } = await params;

    const student = await db.student.findUnique({ where: { id } });
    if (!student) {
      return NextResponse.json({ error: "طالب علم نہیں ملا" }, { status: 404 });
    }

    await db.student.update({
      where: { id },
      data: { isActive: false },
    });

    return NextResponse.json({ message: "طالب علم غیر فعال کر دیا گیا" });
  } catch (error) {
    console.error("Student DELETE error:", error);
    return NextResponse.json({ error: "طالب علم حذف کرنے میں مسئلہ" }, { status: 500 });
  }
}
