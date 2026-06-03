import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";

// GET /api/exams - Get exams
export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "غیر مجاز - پہلے لاگ ان کریں" }, { status: 401 });
    }

    const madrasaId = req.nextUrl.searchParams.get("madrasaId");
    const isActive = req.nextUrl.searchParams.get("isActive");

    if (!madrasaId) {
      return NextResponse.json({ error: "madrasaId ضروری ہے" }, { status: 400 });
    }

    const where: any = { madrasaId };
    if (isActive !== null && isActive !== undefined && isActive !== "") {
      where.isActive = isActive === "true";
    }

    const exams = await db.exam.findMany({
      where,
      include: {
        classes: {
          include: {
            class: { select: { id: true, name: true } },
          },
        },
        categories: true,
        examiners: {
          include: {
            user: { select: { id: true, name: true } },
            classes: {
              include: {
                class: { select: { id: true, name: true } },
              },
            },
          },
        },
      },
      orderBy: { date: "desc" },
    });

    return NextResponse.json({ exams });
  } catch (error) {
    console.error("Exams GET error:", error);
    return NextResponse.json({ error: "امتحانات لوڈ کرنے میں مسئلہ" }, { status: 500 });
  }
}

// POST /api/exams - Create exam
export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "غیر مجاز - پہلے لاگ ان کریں" }, { status: 401 });
    }

    if (user.role !== "NAZIM" && user.role !== "ADMIN") {
      return NextResponse.json({ error: "صرف ناظم امتحان بنا سکتے ہیں" }, { status: 403 });
    }

    const body = await req.json();
    const { madrasaId, title, date, totalMarks, classIds, categories } = body;

    if (!madrasaId || !title || !date || !totalMarks) {
      return NextResponse.json(
        { error: "مدرسہ ID، عنوان، تاریخ اور کل نمبر ضروری ہیں" },
        { status: 400 }
      );
    }

    if (!classIds || !Array.isArray(classIds) || classIds.length === 0) {
      return NextResponse.json({ error: "کم از کم ایک کلاس منتخب کریں" }, { status: 400 });
    }

    if (!categories || !Array.isArray(categories) || categories.length === 0) {
      return NextResponse.json({ error: "کم از کم ایک زمرہ شامل کریں" }, { status: 400 });
    }

    // Create exam with classes and categories
    const exam = await db.exam.create({
      data: {
        madrasaId,
        title,
        date: new Date(date),
        totalMarks,
        classes: {
          create: classIds.map((classId: string) => ({
            classId,
          })),
        },
        categories: {
          create: categories.map((cat: { name: string; totalMarks: number }) => ({
            name: cat.name,
            totalMarks: cat.totalMarks,
          })),
        },
      },
      include: {
        classes: {
          include: { class: { select: { id: true, name: true } } },
        },
        categories: true,
      },
    });

    return NextResponse.json({ exam }, { status: 201 });
  } catch (error) {
    console.error("Exam POST error:", error);
    return NextResponse.json({ error: "امتحان بنانے میں مسئلہ" }, { status: 500 });
  }
}
