import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";

// POST /api/teachers/assign - Assign teacher to class(es)
export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "غیر مجاز - پہلے لاگ ان کریں" }, { status: 401 });
    }

    if (user.role !== "NAZIM" && user.role !== "ADMIN") {
      return NextResponse.json({ error: "صرف ناظم استاد تفویض کر سکتے ہیں" }, { status: 403 });
    }

    const body = await req.json();
    const { teacherId, classIds } = body;

    if (!teacherId || !classIds || !Array.isArray(classIds) || classIds.length === 0) {
      return NextResponse.json(
        { error: "استاد ID اور کلاس IDs ضروری ہیں" },
        { status: 400 }
      );
    }

    // Verify teacher exists and is USTAD
    const teacher = await db.user.findFirst({
      where: { id: teacherId, role: "USTAD" },
    });
    if (!teacher) {
      return NextResponse.json({ error: "استاد نہیں ملا" }, { status: 404 });
    }

    // Create ClassTeacher entries (skip duplicates)
    const created = [];
    for (const classId of classIds) {
      try {
        const ct = await db.classTeacher.create({
          data: { teacherId, classId },
          include: {
            class: { select: { id: true, name: true } },
            teacher: { select: { id: true, name: true } },
          },
        });
        created.push(ct);
      } catch (e: any) {
        // Skip if already exists (unique constraint)
        if (!e.message?.includes("Unique")) {
          throw e;
        }
      }
    }

    return NextResponse.json({ assignments: created }, { status: 201 });
  } catch (error) {
    console.error("Teacher assign POST error:", error);
    return NextResponse.json({ error: "استاد تفویض کرنے میں مسئلہ" }, { status: 500 });
  }
}

// DELETE /api/teachers/assign - Remove teacher from class
export async function DELETE(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "غیر مجاز - پہلے لاگ ان کریں" }, { status: 401 });
    }

    if (user.role !== "NAZIM" && user.role !== "ADMIN") {
      return NextResponse.json({ error: "صرف ناظم استاد ہٹا سکتے ہیں" }, { status: 403 });
    }

    const body = await req.json();
    const { teacherId, classId } = body;

    if (!teacherId || !classId) {
      return NextResponse.json(
        { error: "استاد ID اور کلاس ID ضروری ہیں" },
        { status: 400 }
      );
    }

    await db.classTeacher.deleteMany({
      where: { teacherId, classId },
    });

    return NextResponse.json({ message: "استاد کلاس سے ہٹا دیا گیا" });
  } catch (error) {
    console.error("Teacher unassign DELETE error:", error);
    return NextResponse.json({ error: "استاد ہٹانے میں مسئلہ" }, { status: 500 });
  }
}
