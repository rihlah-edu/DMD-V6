import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";
import bcrypt from "bcryptjs";
import crypto from "crypto";

// Helper: Generate unique username
async function generateUniqueUsername(baseName: string): Promise<string> {
  // Convert Urdu/Arabic name to a simple base, or use a prefix
  const prefix = "ustad";
  let username = "";
  let attempts = 0;

  while (attempts < 20) {
    const randomNum = crypto.randomInt(100, 9999);
    username = `${prefix}${randomNum}`;
    
    const existing = await db.user.findUnique({ where: { username } });
    if (!existing) return username;
    attempts++;
  }

  // Fallback with timestamp
  return `${prefix}${Date.now()}`;
}

// GET /api/teachers - List teachers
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

    const teachers = await db.user.findMany({
      where: {
        role: "USTAD",
        madrasaId,
        status: { not: "REVOKED" },
      },
      include: {
        teacherClasses: {
          include: {
            class: { select: { id: true, name: true } },
          },
        },
      },
      orderBy: { name: "asc" },
    });

    // Only return plainPassword for NAZIM/ADMIN, remove hashed password
    const safeTeachers = teachers.map(({ password, plainPassword, ...rest }) => ({
      ...rest,
      plainPassword: (user.role === "NAZIM" || user.role === "ADMIN") ? plainPassword : null,
    }));

    return NextResponse.json({ teachers: safeTeachers });
  } catch (error) {
    console.error("Teachers GET error:", error);
    return NextResponse.json({ error: "اساتذہ لوڈ کرنے میں مسئلہ" }, { status: 500 });
  }
}

// POST /api/teachers - Create teacher (auto-generates username & password if not provided)
export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "غیر مجاز - پہلے لاگ ان کریں" }, { status: 401 });
    }

    if (user.role !== "NAZIM" && user.role !== "ADMIN") {
      return NextResponse.json({ error: "صرف ناظم استاد شامل کر سکتے ہیں" }, { status: 403 });
    }

    const body = await req.json();
    const { name, username: providedUsername, phone, password: providedPassword, madrasaId } = body;

    if (!name || !madrasaId) {
      return NextResponse.json(
        { error: "نام اور مدرسہ ID ضروری ہیں" },
        { status: 400 }
      );
    }

    // Auto-generate username if not provided
    let username = providedUsername;
    if (!username || !username.trim()) {
      username = await generateUniqueUsername(name);
    } else {
      // Validate username format if provided
      if (!/^[a-zA-Z0-9_]{3,30}$/.test(username)) {
        return NextResponse.json(
          { error: "یوزر نیم صرف انگریزی حروف، نمبرز اور انڈر سکور پر مشتمل ہو (3-30 حروف)" },
          { status: 400 }
        );
      }

      // Check if username already exists
      const existing = await db.user.findUnique({
        where: { username },
      });
      if (existing) {
        return NextResponse.json({ error: "یہ یوزر نیم پہلے سے موجود ہے" }, { status: 400 });
      }
    }

    // Auto-generate 6-digit password if not provided
    let password = providedPassword;
    if (!password || !password.trim()) {
      password = crypto.randomInt(100000, 999999).toString();
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const teacher = await db.user.create({
      data: {
        name,
        username,
        phone: phone || null,
        email: null,
        password: hashedPassword,
        plainPassword: password, // Store for admin/nazim view
        role: "USTAD",
        status: "APPROVED",
        madrasaId,
      },
      include: {
        teacherClasses: {
          include: {
            class: { select: { id: true, name: true } },
          },
        },
      },
    });

    // Remove hashed password from response, but keep plainPassword for display
    const { password: _, ...teacherData } = teacher;

    return NextResponse.json({ teacher: teacherData }, { status: 201 });
  } catch (error) {
    console.error("Teacher POST error:", error);
    return NextResponse.json({ error: "استاد شامل کرنے میں مسئلہ" }, { status: 500 });
  }
}
