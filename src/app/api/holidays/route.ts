import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";

// GET /api/holidays - Get holidays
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

    const holidays = await db.holiday.findMany({
      where: { madrasaId },
      orderBy: { fromDate: "desc" },
    });

    return NextResponse.json({ holidays });
  } catch (error) {
    console.error("Holidays GET error:", error);
    return NextResponse.json({ error: "چھٹیاں لوڈ کرنے میں مسئلہ" }, { status: 500 });
  }
}

// POST /api/holidays - Create holiday
export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "غیر مجاز - پہلے لاگ ان کریں" }, { status: 401 });
    }

    if (user.role !== "NAZIM" && user.role !== "ADMIN") {
      return NextResponse.json({ error: "صرف ناظم چھٹی شامل کر سکتے ہیں" }, { status: 403 });
    }

    const body = await req.json();
    const { madrasaId, title, fromDate, toDate } = body;

    if (!madrasaId || !title || !fromDate || !toDate) {
      return NextResponse.json(
        { error: "مدرسہ ID، عنوان، شروع اور اختتام کی تاریخ ضروری ہے" },
        { status: 400 }
      );
    }

    const holiday = await db.holiday.create({
      data: {
        madrasaId,
        title,
        fromDate: new Date(fromDate),
        toDate: new Date(toDate),
      },
    });

    return NextResponse.json({ holiday }, { status: 201 });
  } catch (error) {
    console.error("Holiday POST error:", error);
    return NextResponse.json({ error: "چھٹی شامل کرنے میں مسئلہ" }, { status: 500 });
  }
}
