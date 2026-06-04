import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";

// GET /api/fees - List fee records with filters
export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const madrasaId = req.nextUrl.searchParams.get("madrasaId");
    const studentId = req.nextUrl.searchParams.get("studentId");
    const month = req.nextUrl.searchParams.get("month");
    const year = req.nextUrl.searchParams.get("year");
    const status = req.nextUrl.searchParams.get("status");
    const classId = req.nextUrl.searchParams.get("classId");

    if (!madrasaId && !studentId) {
      return NextResponse.json({ error: "madrasaId or studentId is required" }, { status: 400 });
    }

    const where: any = {};
    if (madrasaId) where.madrasaId = madrasaId;
    if (studentId) where.studentId = studentId;
    if (month) where.month = Number(month);
    if (year) where.year = Number(year);
    if (status) where.status = status;

    if (classId) {
      const studentsInClass = await db.student.findMany({
        where: { currentClassId: classId, madrasaId },
        select: { id: true },
      });
      const studentIds = studentsInClass.map((s) => s.id);
      where.studentId = { in: studentIds };
    }

    const feeRecords = await db.feeRecord.findMany({
      where,
      include: {
        student: {
          select: {
            id: true,
            name: true,
            fatherName: true,
            fatherWhatsapp: true,
            rollNumber: true,
            currentClassId: true,
            currentClass: { select: { id: true, name: true } },
          },
        },
        payments: {
          orderBy: { createdAt: "desc" },
        },
      },
      orderBy: [{ year: "desc" }, { month: "desc" }, { student: { name: "asc" } }],
    });

    return NextResponse.json({ feeRecords });
  } catch (error) {
    console.error("Fees GET error:", error);
    return NextResponse.json({ error: "Error loading fee records" }, { status: 500 });
  }
}

// POST /api/fees - Generate monthly fee records for a class/madrasa
export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (user.role !== "NAZIM" && user.role !== "ADMIN") {
      return NextResponse.json({ error: "Only administrators can generate fee records" }, { status: 403 });
    }

    const body = await req.json();
    const { madrasaId, classId, month, year } = body;

    if (!madrasaId || !month || !year) {
      return NextResponse.json({ error: "madrasaId, month, and year are required" }, { status: 400 });
    }

    // Get madrasa baseFee
    const madrasa = await db.madrasa.findUnique({ where: { id: madrasaId } });
    if (!madrasa) {
      return NextResponse.json({ error: "Madrasa not found" }, { status: 404 });
    }

    const baseAmount = madrasa.baseFee || 0;
    if (baseAmount === 0) {
      return NextResponse.json({ error: "Base fee is not set. Please set it in Settings first." }, { status: 400 });
    }

    // Get students for the class (or all active students if no class specified)
    const studentWhere: any = { madrasaId, isActive: true };
    if (classId) studentWhere.currentClassId = classId;

    const students = await db.student.findMany({
      where: studentWhere,
      select: { id: true, feeDiscount: true },
    });

    if (students.length === 0) {
      return NextResponse.json({ error: "No active students found" }, { status: 400 });
    }

    // Check for existing fee records
    const existingRecords = await db.feeRecord.findMany({
      where: {
        madrasaId,
        month: Number(month),
        year: Number(year),
        studentId: { in: students.map((s) => s.id) },
      },
      select: { studentId: true },
    });

    const existingStudentIds = new Set(existingRecords.map((r) => r.studentId));
    const newStudents = students.filter((s) => !existingStudentIds.has(s.id));

    if (newStudents.length === 0) {
      return NextResponse.json({ error: "Fee records already exist for this class and month" }, { status: 400 });
    }

    // Create fee records
    const feeRecords = await Promise.all(
      newStudents.map((student) => {
        const discountPercent = student.feeDiscount || 0;
        const payableAmount = Math.round(baseAmount - (baseAmount * discountPercent) / 100);

        return db.feeRecord.create({
          data: {
            studentId: student.id,
            madrasaId,
            month: Number(month),
            year: Number(year),
            baseAmount,
            discountPercent,
            payableAmount,
            status: "UNPAID",
          },
        });
      })
    );

    return NextResponse.json(
      { feeRecords, generated: feeRecords.length },
      { status: 201 }
    );
  } catch (error) {
    console.error("Fees POST error:", error);
    return NextResponse.json({ error: "Error generating fee records" }, { status: 500 });
  }
}
