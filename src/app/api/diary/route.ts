import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";

// GET /api/diary - Get diary entries
export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "غیر مجاز - پہلے لاگ ان کریں" }, { status: 401 });
    }

    const studentId = req.nextUrl.searchParams.get("studentId");
    const classId = req.nextUrl.searchParams.get("classId");
    const date = req.nextUrl.searchParams.get("date");
    const madrasaId = req.nextUrl.searchParams.get("madrasaId");
    const from = req.nextUrl.searchParams.get("from");
    const to = req.nextUrl.searchParams.get("to");

    const where: any = {};

    if (studentId) where.studentId = studentId;
    if (classId) where.classId = classId;

    if (date) {
      const dateObj = new Date(date);
      where.date = {
        gte: new Date(dateObj.getFullYear(), dateObj.getMonth(), dateObj.getDate()),
        lt: new Date(dateObj.getFullYear(), dateObj.getMonth(), dateObj.getDate() + 1),
      };
    } else if (from && to) {
      where.date = {
        gte: new Date(from),
        lte: new Date(to),
      };
    } else if (from) {
      where.date = { gte: new Date(from) };
    } else if (to) {
      where.date = { lte: new Date(to) };
    }

    // If madrasaId provided, filter through student
    if (madrasaId && !studentId) {
      where.student = { madrasaId };
    }

    // If USTAD, only show their class entries
    if (user.role === "USTAD") {
      const teacherClasses = await db.classTeacher.findMany({
        where: { teacherId: user.id },
        select: { classId: true },
      });
      const classIds = teacherClasses.map((tc) => tc.classId);
      if (classId) {
        where.classId = classIds.includes(classId) ? classId : "NONE";
      } else {
        where.classId = { in: classIds };
      }
    }

    const entries = await db.diary.findMany({
      where,
      include: {
        manzilEntries: true,
        student: { select: { id: true, name: true, fatherName: true } },
        ustad: { select: { id: true, name: true } },
        class: { select: { id: true, name: true } },
      },
      orderBy: { date: "desc" },
    });

    return NextResponse.json({ entries });
  } catch (error) {
    console.error("Diary GET error:", error);
    return NextResponse.json({ error: "ڈائری لوڈ کرنے میں مسئلہ" }, { status: 500 });
  }
}

// POST /api/diary - Create/update diary entry
export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "غیر مجاز - پہلے لاگ ان کریں" }, { status: 401 });
    }

    if (user.role !== "USTAD" && user.role !== "NAZIM" && user.role !== "ADMIN") {
      return NextResponse.json({ error: "آپ ڈائری داخل نہیں کر سکتے" }, { status: 403 });
    }

    const body = await req.json();
    const {
      studentId,
      date,
      ustadId,
      classId,
      sabaqSurahId,
      sabaqAyatFrom,
      sabaqAyatTo,
      sabaqErrors,
      sabaqQuality,
      sabqiDelivered,
      sabqiErrors,
      sabqiQuality,
      manzil,
      note,
    } = body;

    if (!studentId || !date || !ustadId || !classId) {
      return NextResponse.json(
        { error: "طالب علم، تاریخ، استاد اور کلاس ID ضروری ہیں" },
        { status: 400 }
      );
    }

    // Validate sabaq ayat range against surah totalAyat
    if (sabaqSurahId && (sabaqAyatFrom || sabaqAyatTo)) {
      const surah = await db.surah.findUnique({ where: { id: sabaqSurahId } });
      if (surah) {
        if (sabaqAyatFrom && sabaqAyatFrom > surah.totalAyat) {
          return NextResponse.json(
            { error: `سورہ کی آیت ${sabaqAyatFrom} کل آیات ${surah.totalAyat} سے زیادہ ہے` },
            { status: 400 }
          );
        }
        if (sabaqAyatTo && sabaqAyatTo > surah.totalAyat) {
          return NextResponse.json(
            { error: `سورہ کی آیت ${sabaqAyatTo} کل آیات ${surah.totalAyat} سے زیادہ ہے` },
            { status: 400 }
          );
        }
      }
    }

    const dateObj = new Date(date);

    // Upsert diary entry on studentId + date
    const diary = await db.diary.upsert({
      where: {
        studentId_date: { studentId, date: dateObj },
      },
      create: {
        studentId,
        date: dateObj,
        ustadId,
        classId,
        sabaqSurahId: sabaqSurahId || null,
        sabaqAyatFrom: sabaqAyatFrom || null,
        sabaqAyatTo: sabaqAyatTo || null,
        sabaqErrors: sabaqErrors || 0,
        sabaqQuality: sabaqQuality || null,
        sabqiDelivered: sabqiDelivered !== undefined ? sabqiDelivered : true,
        sabqiErrors: sabqiErrors || 0,
        sabqiQuality: sabqiQuality || null,
        note: note || null,
      },
      update: {
        ustadId,
        classId,
        sabaqSurahId: sabaqSurahId || null,
        sabaqAyatFrom: sabaqAyatFrom || null,
        sabaqAyatTo: sabaqAyatTo || null,
        sabaqErrors: sabaqErrors || 0,
        sabaqQuality: sabaqQuality || null,
        sabqiDelivered: sabqiDelivered !== undefined ? sabqiDelivered : true,
        sabqiErrors: sabqiErrors || 0,
        sabqiQuality: sabqiQuality || null,
        note: note || null,
      },
      include: { manzilEntries: true },
    });

    // Handle manzil entries - delete existing and recreate
    if (manzil && Array.isArray(manzil)) {
      await db.manzilEntry.deleteMany({ where: { diaryId: diary.id } });

      if (manzil.length > 0) {
        await db.manzilEntry.createMany({
          data: manzil.map((m: any) => ({
            diaryId: diary.id,
            parahId: m.parahId,
            isHalf: m.isHalf || false,
            errors: m.errors || 0,
            quality: m.quality || null,
          })),
        });
      }
    }

    // Refetch with manzil entries
    const result = await db.diary.findUnique({
      where: { id: diary.id },
      include: {
        manzilEntries: true,
        student: { select: { id: true, name: true } },
        ustad: { select: { id: true, name: true } },
      },
    });

    return NextResponse.json({ entry: result });
  } catch (error) {
    console.error("Diary POST error:", error);
    return NextResponse.json({ error: "ڈائری محفوظ کرنے میں مسئلہ" }, { status: 500 });
  }
}

// PUT /api/diary - Update diary entry (mark note as seen by parent)
export async function PUT(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "غیر مجاز - پہلے لاگ ان کریں" }, { status: 401 });
    }

    const body = await req.json();
    const { diaryId, noteSeenByParent } = body;

    if (!diaryId) {
      return NextResponse.json({ error: "diaryId ضروری ہے" }, { status: 400 });
    }

    const diary = await db.diary.findUnique({
      where: { id: diaryId },
      include: { student: { include: { parentLinks: true } } },
    });

    if (!diary) {
      return NextResponse.json({ error: "ڈائری نہیں ملی" }, { status: 404 });
    }

    // Only allow parent of the student or NAZIM/ADMIN to mark as read
    if (user.role === "PARENT") {
      const isParent = diary.student.parentLinks?.some(
        (pl: any) => pl.parentId === user.id
      );
      if (!isParent) {
        return NextResponse.json({ error: "آپ یہ ڈائری اپڈیٹ نہیں کر سکتے" }, { status: 403 });
      }
    } else if (user.role !== "NAZIM" && user.role !== "ADMIN") {
      return NextResponse.json({ error: "آپ یہ ڈائری اپڈیٹ نہیں کر سکتے" }, { status: 403 });
    }

    const updated = await db.diary.update({
      where: { id: diaryId },
      data: {
        noteSeenByParent: noteSeenByParent !== undefined ? noteSeenByParent : true,
        // Record when the parent first saw the note (for 3-day auto-expiry)
        ...(noteSeenByParent && !diary.noteSeenAt ? { noteSeenAt: new Date() } : {}),
      },
    });

    return NextResponse.json({ entry: updated });
  } catch (error) {
    console.error("Diary PUT error:", error);
    return NextResponse.json({ error: "ڈائری اپڈیٹ کرنے میں مسئلہ" }, { status: 500 });
  }
}
