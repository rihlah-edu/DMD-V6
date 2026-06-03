import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";

// GET /api/quran - Get Quran data
export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "غیر مجاز - پہلے لاگ ان کریں" }, { status: 401 });
    }

    const type = req.nextUrl.searchParams.get("type") || "both";

    const result: any = {};

    if (type === "surahs" || type === "both") {
      result.surahs = await db.surah.findMany({
        orderBy: { id: "asc" },
      });
    }

    if (type === "parahs" || type === "both") {
      result.parahs = await db.parah.findMany({
        orderBy: { id: "asc" },
        include: {
          startSurah: { select: { id: true, nameUrdu: true, nameArabic: true } },
          endSurah: { select: { id: true, nameUrdu: true, nameArabic: true } },
        },
      });
    }

    return NextResponse.json(result);
  } catch (error) {
    console.error("Quran GET error:", error);
    return NextResponse.json({ error: "قرآن کا ڈیٹا لوڈ کرنے میں مسئلہ" }, { status: 500 });
  }
}
