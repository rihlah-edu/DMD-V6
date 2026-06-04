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
        { error: "INSTITUTION_CREDENTIALS_REQUIRED" },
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
        { error: "INSTITUTION_NOT_FOUND" },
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
        { error: "WRONG_PASSWORD" },
        { status: 401 }
      );
    }

    // Check if nazim is approved
    if (madrasa.nazim.status !== "APPROVED") {
      return NextResponse.json(
        { error: "ACCOUNT_NOT_APPROVED" },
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
      { error: "VERIFICATION_ERROR" },
      { status: 500 }
    );
  }
}
