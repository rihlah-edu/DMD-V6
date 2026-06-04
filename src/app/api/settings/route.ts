import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";
import bcrypt from "bcryptjs";

// GET /api/settings - Get madrasa settings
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

    const madrasa = await db.madrasa.findUnique({
      where: { id: madrasaId },
      include: {
        holidays: { orderBy: { fromDate: "desc" } },
        nazim: { select: { id: true, name: true, email: true, phone: true } },
      },
    });

    if (!madrasa) {
      return NextResponse.json({ error: "مدرسہ نہیں ملا" }, { status: 404 });
    }

    return NextResponse.json({ settings: madrasa });
  } catch (error) {
    console.error("Settings GET error:", error);
    return NextResponse.json({ error: "ترتیبات لوڈ کرنے میں مسئلہ" }, { status: 500 });
  }
}

// PUT /api/settings - Update madrasa settings
export async function PUT(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "غیر مجاز - پہلے لاگ ان کریں" }, { status: 401 });
    }

    if (user.role !== "NAZIM" && user.role !== "ADMIN") {
      return NextResponse.json({ error: "صرف ناظم ترتیبات اپڈیٹ کر سکتے ہیں" }, { status: 403 });
    }

    const body = await req.json();
    const { madrasaId, name, fontName, fontSize, englishFontName, weeklyHoliday, autoBackup, address, city, phone, baseFee } = body;

    if (!madrasaId) {
      return NextResponse.json({ error: "madrasaId ضروری ہے" }, { status: 400 });
    }

    const madrasa = await db.madrasa.findUnique({ where: { id: madrasaId } });
    if (!madrasa) {
      return NextResponse.json({ error: "مدرسہ نہیں ملا" }, { status: 404 });
    }

    // Premium check for name changes only (font settings are free)
    if (!madrasa.isPremium) {
      if (name && name !== madrasa.name) {
        return NextResponse.json(
          { error: "مدرسے کا نام تبدیل کرنے کے لیے پریمیم اکاؤنٹ ضروری ہے" },
          { status: 400 }
        );
      }
    }

    const updateData: Record<string, any> = {};
    if (name) updateData.name = name;
    if (fontName) updateData.fontName = fontName;
    if (fontSize) updateData.fontSize = fontSize;
    if (englishFontName) updateData.englishFontName = englishFontName;
    if (weeklyHoliday) updateData.weeklyHoliday = weeklyHoliday;
    if (autoBackup) updateData.autoBackup = autoBackup;
    // Contact info — allow setting or clearing
    if (address !== undefined) updateData.address = address || null;
    if (city !== undefined) updateData.city = city || null;
    if (phone !== undefined) updateData.phone = phone || null;
    if (baseFee !== undefined) updateData.baseFee = Number(baseFee) || 0;

    const updated = await db.madrasa.update({
      where: { id: madrasaId },
      data: updateData,
      include: {
        holidays: { orderBy: { fromDate: "desc" } },
        nazim: { select: { id: true, name: true, email: true, phone: true } },
      },
    });

    return NextResponse.json({ settings: updated });
  } catch (error) {
    console.error("Settings PUT error:", error);
    return NextResponse.json({ error: "ترتیبات اپڈیٹ کرنے میں مسئلہ" }, { status: 500 });
  }
}

// PATCH /api/settings - Update user profile (name, phone, password)
export async function PATCH(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "غیر مجاز - پہلے لاگ ان کریں" }, { status: 401 });
    }

    const body = await req.json();
    const { userId, name, phone, currentPassword, newPassword } = body;

    if (!userId) {
      return NextResponse.json({ error: "userId ضروری ہے" }, { status: 400 });
    }

    // Only allow updating own profile (or admin can update anyone)
    if (user.id !== userId && user.role !== "ADMIN") {
      return NextResponse.json({ error: "آپ صرف اپنا پروفائل بدل سکتے ہیں" }, { status: 403 });
    }

    const targetUser = await db.user.findUnique({ where: { id: userId } });
    if (!targetUser) {
      return NextResponse.json({ error: "صارف نہیں ملا" }, { status: 404 });
    }

    const updateData: Record<string, any> = {};
    if (name) updateData.name = name;
    if (phone !== undefined) updateData.phone = phone || null;

    // Password change requires current password verification
    if (newPassword) {
      if (!currentPassword) {
        return NextResponse.json({ error: "حالیہ پاس ورڈ درج کریں" }, { status: 400 });
      }

      const isValid = await bcrypt.compare(currentPassword, targetUser.password);
      if (!isValid) {
        return NextResponse.json({ error: "حالیہ پاس ورڈ غلط ہے" }, { status: 400 });
      }

      if (newPassword.length < 4) {
        return NextResponse.json({ error: "نئے پاس ورڈ میں کم از کم 4 حرف ہوں" }, { status: 400 });
      }

      const hashedPassword = await bcrypt.hash(newPassword, 10);
      updateData.password = hashedPassword;
      updateData.plainPassword = newPassword;
    }

    const updated = await db.user.update({
      where: { id: userId },
      data: updateData,
      select: { id: true, name: true, phone: true, email: true, role: true },
    });

    return NextResponse.json({ user: updated });
  } catch (error) {
    console.error("Settings PATCH error:", error);
    return NextResponse.json({ error: "پروفائل اپڈیٹ کرنے میں مسئلہ" }, { status: 500 });
  }
}
