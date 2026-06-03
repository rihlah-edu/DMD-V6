import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";

// GET /api/admin/lookup - Search institutions by Nazim phone number
export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "غیر مجاز" }, { status: 401 });
    }

    if (user.role !== "ADMIN") {
      return NextResponse.json({ error: "صرف ایڈمن تلاش کر سکتا ہے" }, { status: 403 });
    }

    const phone = req.nextUrl.searchParams.get("phone");
    if (!phone || phone.trim().length < 5) {
      return NextResponse.json(
        { error: "درست فون نمبر درج کریں" },
        { status: 400 }
      );
    }

    // Normalize the phone number for search (digits only)
    const phoneDigits = phone.replace(/\D/g, "");

    // Search for nazims whose phone matches (partial or full match)
    const nazims = await db.user.findMany({
      where: {
        role: "NAZIM",
        phone: {
          contains: phoneDigits.length >= 10 ? phoneDigits : phone.trim(),
        },
      },
      include: {
        managedMadrasa: {
          include: {
            _count: {
              select: {
                classes: true,
                students: true,
              },
            },
          },
        },
      },
    });

    // If no exact match, try a broader search with the last 10 digits
    let results = nazims.filter((n) => n.managedMadrasa);

    if (results.length === 0 && phoneDigits.length >= 10) {
      const last10 = phoneDigits.slice(-10);
      const broader = await db.user.findMany({
        where: {
          role: "NAZIM",
          phone: { contains: last10 },
        },
        include: {
          managedMadrasa: {
            include: {
              _count: {
                select: {
                  classes: true,
                  students: true,
                },
              },
            },
          },
        },
      });
      results = broader.filter((n) => n.managedMadrasa);
    }

    const mapped = results.map((n) => ({
      madrasaId: n.managedMadrasa!.id,
      madrasaName: n.managedMadrasa!.name,
      madrasaUsername: n.managedMadrasa!.madrasaUsername,
      nazimName: n.name,
      nazimUsername: n.username,
      nazimPhone: n.phone || "",
      nazimStatus: n.status,
      nazimId: n.id,
      isPremium: n.managedMadrasa!.isPremium,
      totalClasses: n.managedMadrasa!._count.classes,
      totalStudents: n.managedMadrasa!._count.students,
    }));

    return NextResponse.json({ results: mapped });
  } catch (error) {
    console.error("Admin lookup error:", error);
    return NextResponse.json(
      { error: "تلاش میں مسئلہ ہوا" },
      { status: 500 }
    );
  }
}
