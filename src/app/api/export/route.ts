import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const madrasaId = searchParams.get("madrasaId");
    const type = searchParams.get("type") || "students"; // students, attendance, diary

    if (!madrasaId) {
      return NextResponse.json({ error: "madrasaId is required" }, { status: 400 });
    }

    let csvContent = "";
    let filename = "";

    if (type === "students") {
      const students = await db.student.findMany({
        where: { madrasaId, isActive: true },
        include: { currentClass: { select: { name: true } } },
        orderBy: { rollNumber: "asc" },
      });

      const headers = ["Roll Number", "Name", "Father Name", "Class", "Date of Birth", "Father WhatsApp", "Address", "Admission Date"];
      const rows = students.map(s => [
        s.rollNumber,
        `"${s.name}"`,
        `"${s.fatherName}"`,
        `"${s.currentClass?.name || ""}"`,
        s.dateOfBirth ? new Date(s.dateOfBirth).toISOString().split("T")[0] : "",
        s.fatherWhatsapp || "",
        `"${s.homeAddress || ""}"`,
        new Date(s.admissionDate).toISOString().split("T")[0],
      ]);

      csvContent = [headers.join(","), ...rows.map(r => r.join(","))].join("\n");
      filename = `students_${new Date().toISOString().split("T")[0]}.csv`;
    } else if (type === "attendance") {
      const classId = searchParams.get("classId");
      const date = searchParams.get("date");

      if (!classId || !date) {
        return NextResponse.json({ error: "classId and date are required for attendance export" }, { status: 400 });
      }

      const records = await db.attendance.findMany({
        where: { classId, date: new Date(date) },
        include: { student: { select: { name: true, fatherName: true, rollNumber: true } } },
        orderBy: { student: { rollNumber: "asc" } },
      });

      const headers = ["Roll Number", "Name", "Father Name", "Status"];
      const rows = records.map(r => [
        r.student.rollNumber,
        `"${r.student.name}"`,
        `"${r.student.fatherName}"`,
        r.status,
      ]);

      csvContent = [headers.join(","), ...rows.map(r => r.join(","))].join("\n");
      filename = `attendance_${date}_${classId}.csv`;
    } else if (type === "diary") {
      const classId = searchParams.get("classId");
      const date = searchParams.get("date");

      if (!classId || !date) {
        return NextResponse.json({ error: "classId and date are required for diary export" }, { status: 400 });
      }

      const entries = await db.diary.findMany({
        where: { classId, date: new Date(date) },
        include: {
          student: { select: { name: true, fatherName: true, rollNumber: true } },
          manzilEntries: { include: { diary: true } },
        },
        orderBy: { student: { rollNumber: "asc" } },
      });

      const headers = ["Roll Number", "Name", "Sabaq Ayat", "Sabaq Errors", "Sabaq Quality", "Sabqi Errors", "Sabqi Quality", "Note"];
      const rows = entries.map(e => [
        e.student.rollNumber,
        `"${e.student.name}"`,
        e.sabaqAyatFrom && e.sabaqAyatTo ? `${e.sabaqAyatFrom}-${e.sabaqAyatTo}` : "",
        String(e.sabaqErrors),
        e.sabaqQuality || "",
        String(e.sabqiErrors),
        e.sabqiQuality || "",
        `"${e.note || ""}"`,
      ]);

      csvContent = [headers.join(","), ...rows.map(r => r.join(","))].join("\n");
      filename = `diary_${date}_${classId}.csv`;
    }

    return new NextResponse(csvContent, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  } catch (error) {
    console.error("Export API error:", error);
    return NextResponse.json({ error: "Export failed" }, { status: 500 });
  }
}
