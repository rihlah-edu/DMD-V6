import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

// GET /api/auth/teachers-list - Public: Get teacher names for login dropdown
// Requires madrasaId (obtained after institution verification)
export async function GET(req: NextRequest) {
  try {
    const madrasaId = req.nextUrl.searchParams.get("madrasaId");
    if (!madrasaId) {
      return NextResponse.json({ error: "madrasaId ضروری ہے" }, { status: 400 });
    }

    // Verify madrasa exists
    const madrasa = await db.madrasa.findUnique({
      where: { id: madrasaId },
    });

    if (!madrasa) {
      return NextResponse.json({ error: "ادارہ موجود نہیں" }, { status: 404 });
    }

    // Get approved teachers in this madrasa
    const teachers = await db.user.findMany({
      where: {
        role: "USTAD",
        madrasaId,
        status: "APPROVED",
      },
      select: {
        id: true,
        name: true,
        username: true,
      },
      orderBy: { name: "asc" },
    });

    return NextResponse.json({ teachers });
  } catch (error) {
    console.error("Teachers list error:", error);
    return NextResponse.json({ error: "اساتذہ کی فہرست لوڈ کرنے میں مسئلہ" }, { status: 500 });
  }
}
