import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";

// DELETE /api/students/[id]/permanent-delete - Hard delete a student and all related records
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "غیر مجاز" }, { status: 401 });
    }

    // Only ADMIN or NAZIM can permanently delete students
    if (user.role !== "ADMIN" && user.role !== "NAZIM") {
      return NextResponse.json(
        { error: "صرف ایڈمن یا ناظم طالب علم مستقل حذف کر سکتا ہے" },
        { status: 403 }
      );
    }

    const { id } = await params;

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

    // Step 1: Create audit log BEFORE deleting the student
    // The audit log will be cascade-deleted along with the student,
    // but we capture the moment for any logging/notifications
    await db.studentAuditLog.create({
      data: {
        studentId: id,
        adminId: user.id,
        adminName: user.name,
        studentName: student.name,
        previousStatus: student.isActive ? "ACTIVE" : "INACTIVE",
        newStatus: "DELETED",
        action: "PERMANENT_DELETE",
        notes: `طالب علم "${student.name}" (رول نمبر: ${student.rollNumber}) کو مستقل حذف کر دیا گیا`,
      },
    });

    // Step 2: Hard delete the student record
    // This cascades to: Diary (→ ManzilEntry), Attendance, ClassHistory,
    // Result (→ ResultMark), ParentStudent, StudentSummary, StudentAuditLog
    await db.student.delete({
      where: { id },
    });

    return NextResponse.json({
      message: `طالب علم "${student.name}" مستقل حذف کر دیا گیا`,
      deletedStudent: {
        id: student.id,
        name: student.name,
        rollNumber: student.rollNumber,
      },
    });
  } catch (error) {
    console.error("Student permanent delete error:", error);
    return NextResponse.json(
      { error: "طالب علم مستقل حذف کرنے میں مسئلہ" },
      { status: 500 }
    );
  }
}
