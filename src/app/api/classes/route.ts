import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";

// GET /api/classes - List classes
export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "غیر مجاز - پہلے لاگ ان کریں" }, { status: 401 });
    }

    const madrasaId = req.nextUrl.searchParams.get("madrasaId");
    if (!madrasaId) {
      return NextResponse.json({ error: "madrasaId ضروری ہے" }, { status: 400 });
    }

    const where: any = { madrasaId };

    // If user is USTAD, only return their assigned classes
    if (user.role === "USTAD") {
      const teacherClasses = await db.classTeacher.findMany({
        where: { teacherId: user.id },
        select: { classId: true },
      });
      const classIds = teacherClasses.map((tc) => tc.classId);
      where.id = { in: classIds };
    }

    const classes = await db.class.findMany({
      where,
      include: {
        teachers: {
          include: {
            teacher: {
              select: { id: true, name: true, phone: true },
            },
          },
        },
        _count: {
          select: { students: true },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ classes });
  } catch (error) {
    console.error("Classes GET error:", error);
    return NextResponse.json({ error: "کلاسز لوڈ کرنے میں مسئلہ" }, { status: 500 });
  }
}

// POST /api/classes - Create class
export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "غیر مجاز - پہلے لاگ ان کریں" }, { status: 401 });
    }

    if (user.role !== "NAZIM" && user.role !== "ADMIN") {
      return NextResponse.json({ error: "صرف ناظم کلاس بنا سکتے ہیں" }, { status: 403 });
    }

    const body = await req.json();
    const { name, madrasaId } = body;

    if (!name || !madrasaId) {
      return NextResponse.json({ error: "نام اور مدرسہ ID ضروری ہے" }, { status: 400 });
    }

    // Check madrasa class limit
    const madrasa = await db.madrasa.findUnique({ where: { id: madrasaId } });
    if (!madrasa) {
      return NextResponse.json({ error: "مدرسہ نہیں ملا" }, { status: 404 });
    }

    const classCount = await db.class.count({ where: { madrasaId } });
    const maxClasses = madrasa.isPremium ? 999 : 3;

    if (classCount >= maxClasses) {
      return NextResponse.json(
        {
          error: `کلاسز کی حد پوری ہوگئی (${maxClasses})۔ پریمیم اکاؤنٹ میں لامحدود کلاسز کی اجازت ہے`,
        },
        { status: 400 }
      );
    }

    const newClass = await db.class.create({
      data: { name, madrasaId },
      include: {
        teachers: {
          include: {
            teacher: { select: { id: true, name: true, phone: true } },
          },
        },
      },
    });

    return NextResponse.json({ class: newClass }, { status: 201 });
  } catch (error) {
    console.error("Class POST error:", error);
    return NextResponse.json({ error: "کلاس بنانے میں مسئلہ" }, { status: 500 });
  }
}
