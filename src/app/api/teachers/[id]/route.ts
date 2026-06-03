import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";
import bcrypt from "bcryptjs";
import crypto from "crypto";

// PUT /api/teachers/[id] - Update teacher info (name, phone)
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
      return NextResponse.json({ error: "صرف ناظم استاد کی معلومات اپڈیٹ کر سکتا ہے" }, { status: 403 });
    }

    const { id } = await params;
    const body = await req.json();
    const { name, phone } = body;

    if (!name || !name.trim()) {
      return NextResponse.json({ error: "نام ضروری ہے" }, { status: 400 });
    }

    const teacher = await db.user.findUnique({ where: { id } });

    if (!teacher || teacher.role !== "USTAD") {
      return NextResponse.json({ error: "استاد نہیں ملا" }, { status: 404 });
    }

    // Verify teacher belongs to same madrasa
    if (user.role === "NAZIM" && teacher.madrasaId !== user.madrasaId) {
      return NextResponse.json({ error: "یہ استاد آپ کے ادارے کا نہیں" }, { status: 403 });
    }

    const updated = await db.user.update({
      where: { id },
      data: {
        name: name.trim(),
        phone: phone?.trim() || null,
      },
    });

    return NextResponse.json({ success: true, teacher: { id: updated.id, name: updated.name, phone: updated.phone } });
  } catch (error) {
    console.error("Teacher PUT error:", error);
    return NextResponse.json({ error: "استاد کی معلومات اپڈیٹ کرنے میں مسئلہ" }, { status: 500 });
  }
}

// PATCH /api/teachers/[id] - Regenerate teacher password
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "غیر مجاز" }, { status: 401 });
    }

    if (user.role !== "NAZIM" && user.role !== "ADMIN") {
      return NextResponse.json({ error: "صرف ناظم پاسورڈ ری جنریٹ کر سکتا ہے" }, { status: 403 });
    }

    const { id } = await params;
    const body = await req.json();
    const { action } = body;

    if (action === "REGENERATE_PASSWORD") {
      const teacher = await db.user.findUnique({
        where: { id },
      });

      if (!teacher || teacher.role !== "USTAD") {
        return NextResponse.json({ error: "استاد نہیں ملا" }, { status: 404 });
      }

      // Verify teacher belongs to same madrasa
      if (user.role === "NAZIM" && teacher.madrasaId !== user.madrasaId) {
        return NextResponse.json({ error: "یہ استاد آپ کے ادارے کا نہیں" }, { status: 403 });
      }

      // Generate new 6-digit password
      const newPassword = crypto.randomInt(100000, 999999).toString();
      const hashedPassword = await bcrypt.hash(newPassword, 10);

      await db.user.update({
        where: { id },
        data: {
          password: hashedPassword,
          plainPassword: newPassword,
        },
      });

      return NextResponse.json({ success: true, newPassword });
    }

    return NextResponse.json({ error: "غلط عمل" }, { status: 400 });
  } catch (error) {
    console.error("Teacher PATCH error:", error);
    return NextResponse.json({ error: "پاسورڈ ری جنریٹ کرنے میں مسئلہ" }, { status: 500 });
  }
}

// DELETE /api/teachers/[id] - Delete a teacher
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
      return NextResponse.json({ error: "صرف ناظم استاد حذف کر سکتا ہے" }, { status: 403 });
    }

    const { id } = await params;

    const teacher = await db.user.findUnique({
      where: { id },
      include: {
        teacherClasses: true,
        diaryEntries: { take: 1 },
      },
    });

    if (!teacher || teacher.role !== "USTAD") {
      return NextResponse.json({ error: "استاد نہیں ملا" }, { status: 404 });
    }

    // Verify teacher belongs to same madrasa
    if (user.role === "NAZIM" && teacher.madrasaId !== user.madrasaId) {
      return NextResponse.json({ error: "یہ استاد آپ کے ادارے کا نہیں" }, { status: 403 });
    }

    // Delete class-teacher associations first
    if (teacher.teacherClasses.length > 0) {
      await db.classTeacher.deleteMany({
        where: { teacherId: id },
      });
    }

    // Delete the teacher user
    await db.user.delete({
      where: { id },
    });

    return NextResponse.json({ success: true, message: "استاد کامیابی سے حذف ہو گیا" });
  } catch (error) {
    console.error("Teacher DELETE error:", error);
    return NextResponse.json({ error: "استاد حذف کرنے میں مسئلہ" }, { status: 500 });
  }
}
