import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";
import { generateRollNumber } from "@/lib/roll-number";

// GET /api/students - List students
export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "غیر مجاز - پہلے لاگ ان کریں" }, { status: 401 });
    }

    const madrasaId = req.nextUrl.searchParams.get("madrasaId");
    const classId = req.nextUrl.searchParams.get("classId");
    const isActive = req.nextUrl.searchParams.get("isActive");
    const parentId = req.nextUrl.searchParams.get("parentId");

    const where: any = {};
    if (madrasaId) where.madrasaId = madrasaId;
    if (classId) where.currentClassId = classId;
    if (isActive !== null && isActive !== undefined && isActive !== "") {
      where.isActive = isActive === "true";
    }

    // If PARENT, force filter by parentId (only show linked children)
    if (user.role === "PARENT" || parentId) {
      const pId = parentId || user.id;
      const parentLinks = await db.parentStudent.findMany({
        where: { parentId: pId },
        select: { studentId: true },
      });
      const childIds = parentLinks.map((pl) => pl.studentId);
      where.id = { in: childIds };
    }

    // If USTAD, filter to their assigned classes
    if (user.role === "USTAD") {
      const teacherClasses = await db.classTeacher.findMany({
        where: { teacherId: user.id },
        select: { classId: true },
      });
      const classIds = teacherClasses.map((tc) => tc.classId);
      where.currentClassId = classId ? (classIds.includes(classId) ? classId : "NONE") : { in: classIds };
    }

    // For PARENT role, include class teachers so parent can see teacher name
    const classInclude = user.role === "PARENT"
      ? {
          select: {
            id: true,
            name: true,
            teachers: {
              include: {
                teacher: { select: { id: true, name: true } },
              },
            },
          },
        }
      : { select: { id: true, name: true } };

    const students = await db.student.findMany({
      where,
      include: {
        currentClass: classInclude,
        parentLinks: {
          include: { parent: { select: { id: true, name: true } } },
        },
      },
      orderBy: { name: "asc" },
    });

    return NextResponse.json({ students });
  } catch (error) {
    console.error("Students GET error:", error);
    return NextResponse.json({ error: "طلباء لوڈ کرنے میں مسئلہ" }, { status: 500 });
  }
}

// POST /api/students - Create student
export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "غیر مجاز - پہلے لاگ ان کریں" }, { status: 401 });
    }

    if (user.role !== "NAZIM" && user.role !== "ADMIN" && user.role !== "USTAD") {
      return NextResponse.json({ error: "آپ طالب علم شامل نہیں کر سکتے" }, { status: 403 });
    }

    const body = await req.json();
    const {
      name,
      fatherName,
      dateOfBirth,
      admissionDate,
      fatherWhatsapp,
      homeAddress,
      currentClassId,
      madrasaId,
      rollNumberMode,
      manualRollNumber,
      feeDiscount,
    } = body;

    if (!name || !fatherName || !currentClassId || !madrasaId) {
      return NextResponse.json(
        { error: "نام، والد کا نام، کلاس اور مدرسہ ID ضروری ہے" },
        { status: 400 }
      );
    }

    // Verify class belongs to madrasa
    const classExists = await db.class.findFirst({
      where: { id: currentClassId, madrasaId },
    });
    if (!classExists) {
      return NextResponse.json({ error: "یہ کلاس اس مدرسے میں نہیں ہے" }, { status: 400 });
    }

    // Roll number: manual or auto
    let rollNumber: string;
    const admDate = admissionDate ? new Date(admissionDate) : new Date();

    if (rollNumberMode === "manual" && manualRollNumber) {
      // Validate format: DDYY + 1 English letter + 2 digits
      if (!/^\d{2}\d{2}[A-Z]\d{2}$/.test(manualRollNumber)) {
        return NextResponse.json(
          { error: "رول نمبر کا فارمیٹ غلط ہے (مثلاً 1525A01)" },
          { status: 400 }
        );
      }
      // Check uniqueness
      const existing = await db.student.findUnique({
        where: { rollNumber: manualRollNumber },
      });
      if (existing) {
        return NextResponse.json(
          { error: "یہ رول نمبر پہلے سے موجود ہے" },
          { status: 400 }
        );
      }
      rollNumber = manualRollNumber;
    } else {
      // Auto-generate unique roll number based on admission date
      rollNumber = await generateRollNumber(madrasaId, admDate);
    }

    const student = await db.student.create({
      data: {
        name,
        fatherName,
        dateOfBirth: dateOfBirth ? new Date(dateOfBirth) : null,
        admissionDate: admDate,
        fatherWhatsapp: fatherWhatsapp || null,
        homeAddress: homeAddress || null,
        rollNumber,
        currentClassId,
        madrasaId,
        feeDiscount: feeDiscount ? Number(feeDiscount) : 0,
      },
    });

    // Create ClassHistory entry
    await db.classHistory.create({
      data: {
        studentId: student.id,
        classId: currentClassId,
        fromDate: student.admissionDate,
      },
    });

    const result = await db.student.findUnique({
      where: { id: student.id },
      include: {
        currentClass: { select: { id: true, name: true } },
      },
    });

    return NextResponse.json({ student: result }, { status: 201 });
  } catch (error) {
    console.error("Student POST error:", error);
    return NextResponse.json({ error: "طالب علم شامل کرنے میں مسئلہ" }, { status: 500 });
  }
}
