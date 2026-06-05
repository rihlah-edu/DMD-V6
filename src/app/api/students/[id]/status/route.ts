import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";

// PATCH /api/students/[id]/status - Toggle student status (reactivate only)
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "غیر مجاز" }, { status: 401 });
    }

    // Only ADMIN or NAZIM can toggle student status
    if (user.role !== "ADMIN" && user.role !== "NAZIM") {
      return NextResponse.json(
        { error: "صرف ایڈمن یا ناظم طالب علم کی حالت تبدیل کر سکتا ہے" },
        { status: 403 }
      );
    }

    const { id } = await params;
    const body = await req.json();
    const { isActive } = body;

    // Only allow reactivation (isActive=true) via this endpoint
    // For deactivation, the archive endpoint must be used
    if (isActive !== true) {
      return NextResponse.json(
        {
          error:
            "غیر فعال کرنے کے لیے آرکائیو اینڈپوائنٹ استعمال کریں",
          hint: "POST /api/students/[id]/archive",
        },
        { status: 400 }
      );
    }

    // Find the student
    const student = await db.student.findUnique({
      where: { id },
    });

    if (!student) {
      return NextResponse.json(
        { error: "طالب علم نہیں ملا" },
        { status: 404 }
      );
    }

    if (student.isActive) {
      return NextResponse.json(
        { error: "طالب علم پہلے ہی فعال ہے" },
        { status: 400 }
      );
    }

    // Reactivate the student
    const updatedStudent = await db.student.update({
      where: { id },
      data: {
        isActive: true,
        exitDate: null,
      },
    });

    // Create audit log for reactivation
    await db.studentAuditLog.create({
      data: {
        studentId: id,
        adminId: user.id,
        adminName: user.name,
        studentName: student.name,
        previousStatus: "INACTIVE",
        newStatus: "ACTIVE",
        action: "ACTIVATE",
        notes: "طالب علم کو دوبارہ فعال کیا گیا",
      },
    });

    return NextResponse.json({
      message: "طالب علم دوبارہ فعال کر دیا گیا",
      student: updatedStudent,
    });
  } catch (error) {
    console.error("Student status toggle error:", error);
    return NextResponse.json(
      { error: "طالب علم کی حالت تبدیل کرنے میں مسئلہ" },
      { status: 500 }
    );
  }
}
