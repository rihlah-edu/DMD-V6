import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import bcrypt from "bcryptjs";

// POST /api/auth/verify-institution - Verify institution credentials
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { madrasaUsername, madrasaPassword } = body;

    if (!madrasaUsername || !madrasaPassword) {
      return NextResponse.json(
        { error: "ادارے کا یوزر نیم اور پاسورڈ ضروری ہیں" },
        { status: 400 }
      );
    }

    // Find madrasa by username
    const madrasa = await db.madrasa.findUnique({
      where: { madrasaUsername },
      include: {
        nazim: {
          select: {
            id: true,
            name: true,
            status: true,
          },
        },
      },
    });

    if (!madrasa) {
      return NextResponse.json(
        { error: "یہ ادارہ موجود نہیں ہے" },
        { status: 404 }
      );
    }

    // Verify 4-digit PIN
    const isPasswordValid = await bcrypt.compare(
      madrasaPassword,
      madrasa.madrasaPassword
    );

    if (!isPasswordValid) {
      return NextResponse.json(
        { error: "پاسورڈ غلط ہے" },
        { status: 401 }
      );
    }

    // Check if nazim is approved
    if (madrasa.nazim.status !== "APPROVED") {
      return NextResponse.json(
        { error: "ادارے کا اکاؤنٹ ابھی منظور نہیں ہوا" },
        { status: 403 }
      );
    }

    return NextResponse.json({
      verified: true,
      madrasaId: madrasa.id,
      madrasaName: madrasa.name,
      nazimName: madrasa.nazim.name,
      isPremium: madrasa.isPremium || false,
    });
  } catch (error) {
    console.error("Institution verification error:", error);
    return NextResponse.json(
      { error: "تصدیق میں مسئلہ ہوا" },
      { status: 500 }
    );
  }
}
