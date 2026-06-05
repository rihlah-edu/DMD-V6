import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";
import bcrypt from "bcryptjs";
import { v4 as uuidv4 } from "uuid";

// DELETE /api/exams/examiner - Delete examiner completely
export async function DELETE(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "غیر مجاز - پہلے لاگ ان کریں" }, { status: 401 });
    }

    if (user.role !== "NAZIM" && user.role !== "ADMIN") {
      return NextResponse.json(
        { error: "صرف ناظم ممتحن حذف کر سکتے ہیں" },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(req.url);
    const examinerId = searchParams.get("examinerId");

    if (!examinerId) {
      return NextResponse.json(
        { error: "ممتحن ID ضروری ہے" },
        { status: 400 }
      );
    }

    // Find examiner
    const examiner = await db.examiner.findUnique({
      where: { id: examinerId },
      include: { exam: { select: { madrasaId: true } } },
    });

    if (!examiner) {
      return NextResponse.json({ error: "ممتحن نہیں ملا" }, { status: 404 });
    }

    // Verify the examiner belongs to the same madrasa
    if (examiner.exam.madrasaId !== user.madrasaId && user.role !== "ADMIN") {
      return NextResponse.json(
        { error: "یہ ممتحن آپ کے مدرسے سے متعلق نہیں" },
        { status: 403 }
      );
    }

    // Delete examiner classes first, then examiner, then the user
    await db.$transaction(async (tx) => {
      // Delete examiner class associations
      await tx.examinerClass.deleteMany({
        where: { examinerId },
      });

      // Delete the examiner record
      await tx.examiner.delete({
        where: { id: examinerId },
      });

      // Delete the mumtahin user
      await tx.user.delete({
        where: { id: examiner.userId },
      });
    });

    return NextResponse.json({ message: "ممتحن کامیابی سے حذف ہو گیا" });
  } catch (error) {
    console.error("Examiner DELETE error:", error);
    return NextResponse.json({ error: "ممتحن حذف کرنے میں مسئلہ" }, { status: 500 });
  }
}

// POST /api/exams/examiner - Assign examiner with name, phone, and classes
export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "غیر مجاز - پہلے لاگ ان کریں" }, { status: 401 });
    }

    if (user.role !== "NAZIM" && user.role !== "ADMIN") {
      return NextResponse.json(
        { error: "صرف ناظم ممتحن تفویض کر سکتے ہیں" },
        { status: 403 }
      );
    }

    const body = await req.json();
    const { examId, classIds, name, phone } = body;

    if (!examId || !classIds || !Array.isArray(classIds) || classIds.length === 0) {
      return NextResponse.json(
        { error: "امتحان ID اور کلاس IDs ضروری ہیں" },
        { status: 400 }
      );
    }

    if (!name || !name.trim()) {
      return NextResponse.json(
        { error: "ممتحن کا نام ضروری ہے" },
        { status: 400 }
      );
    }

    if (!phone || !phone.trim()) {
      return NextResponse.json(
        { error: "ممتحن کا فون نمبر ضروری ہے" },
        { status: 400 }
      );
    }

    // Verify exam exists
    const exam = await db.exam.findUnique({ where: { id: examId } });
    if (!exam) {
      return NextResponse.json({ error: "امتحان نہیں ملا" }, { status: 404 });
    }

    // Generate simple credentials
    // Username: m_ + last 4 digits of phone + random 4 chars
    const phoneDigits = phone.replace(/\D/g, "");
    const phoneSuffix = phoneDigits.length >= 4 ? phoneDigits.slice(-4) : phoneDigits.padStart(4, "0");
    const randomSuffix = uuidv4().slice(0, 4);
    const username = `m_${phoneSuffix}_${randomSuffix}`;

    // Password: 6-digit random code
    const rawPassword = String(Math.floor(100000 + Math.random() * 900000));
    const hashedPassword = await bcrypt.hash(rawPassword, 10);

    // Expiry: midnight of the next day after assignment
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 1); // next day
    expiresAt.setHours(0, 0, 0, 0); // midnight start of next day

    // Create MUMTAHIN user with provided name and phone
    const mumtahinUser = await db.user.create({
      data: {
        name: name.trim(),
        username,
        phone: phone.trim(),
        email: `${username}@hifz.app`,
        password: hashedPassword,
        plainPassword: rawPassword, // stored so admin can view
        role: "MUMTAHIN",
        status: "APPROVED",
        madrasaId: exam.madrasaId,
      },
    });

    // Create Examiner record
    const examiner = await db.examiner.create({
      data: {
        examId,
        userId: mumtahinUser.id,
        username,
        password: hashedPassword,
        expiresAt,
        classes: {
          create: classIds.map((classId: string) => ({
            classId,
          })),
        },
      },
      include: {
        user: { select: { id: true, name: true, phone: true } },
        classes: {
          include: {
            class: { select: { id: true, name: true } },
          },
        },
      },
    });

    return NextResponse.json(
      {
        examiner,
        credentials: {
          username,
          password: rawPassword,
          expiresAt,
          name: name.trim(),
          phone: phone.trim(),
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Examiner POST error:", error);
    return NextResponse.json({ error: "ممتحن تفویض کرنے میں مسئلہ" }, { status: 500 });
  }
}
