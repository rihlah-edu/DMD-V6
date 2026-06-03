import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";

// GET /api/classes/[id] - Get single class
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

    const classData = await db.class.findUnique({
      where: { id },
      include: {
        teachers: {
          include: {
            teacher: { select: { id: true, name: true, phone: true } },
          },
        },
        students: {
          where: { isActive: true },
          select: {
            id: true,
            name: true,
            fatherName: true,
            admissionDate: true,
          },
          orderBy: { name: "asc" },
        },
        _count: {
          select: { students: true, diaryEntries: true },
        },
      },
    });

    if (!classData) {
      return NextResponse.json({ error: "کلاس نہیں ملی" }, { status: 404 });
    }

    return NextResponse.json({ class: classData });
  } catch (error) {
    console.error("Class GET error:", error);
    return NextResponse.json({ error: "کلاس لوڈ کرنے میں مسئلہ" }, { status: 500 });
  }
}

// PUT /api/classes/[id] - Update class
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
      return NextResponse.json({ error: "صرف ناظم کلاس اپڈیٹ کر سکتے ہیں" }, { status: 403 });
    }

    const { id } = await params;
    const body = await req.json();
    const { name } = body;

    if (!name) {
      return NextResponse.json({ error: "کلاس کا نام ضروری ہے" }, { status: 400 });
    }

    const existingClass = await db.class.findUnique({ where: { id } });
    if (!existingClass) {
      return NextResponse.json({ error: "کلاس نہیں ملی" }, { status: 404 });
    }

    const updated = await db.class.update({
      where: { id },
      data: { name },
      include: {
        teachers: {
          include: {
            teacher: { select: { id: true, name: true, phone: true } },
          },
        },
      },
    });

    return NextResponse.json({ class: updated });
  } catch (error) {
    console.error("Class PUT error:", error);
    return NextResponse.json({ error: "کلاس اپڈیٹ کرنے میں مسئلہ" }, { status: 500 });
  }
}

// DELETE /api/classes/[id] - Delete class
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
      return NextResponse.json({ error: "صرف ناظم کلاس حذف کر سکتے ہیں" }, { status: 403 });
    }

    const { id } = await params;

    const existingClass = await db.class.findUnique({
      where: { id },
      include: { _count: { select: { students: true } } },
    });

    if (!existingClass) {
      return NextResponse.json({ error: "کلاس نہیں ملی" }, { status: 404 });
    }

    if (existingClass._count.students > 0) {
      return NextResponse.json(
        { error: "اس کلاس میں طلباء موجود ہیں۔ پہلے طلباء منتقل کریں" },
        { status: 400 }
      );
    }

    await db.class.delete({ where: { id } });

    return NextResponse.json({ message: "کلاس حذف ہو گئی" });
  } catch (error) {
    console.error("Class DELETE error:", error);
    return NextResponse.json({ error: "کلاس حذف کرنے میں مسئلہ" }, { status: 500 });
  }
}
