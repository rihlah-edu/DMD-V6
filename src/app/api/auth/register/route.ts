import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import bcrypt from "bcryptjs";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      name,
      username,
      phone,
      password,
      role,
      // Institution credentials
      madrasaName,
      madrasaUsername,
      madrasaPassword,
    } = body;

    // Validate required fields
    if (!name || !username || !phone || !password) {
      return NextResponse.json(
        { error: "REQUIRED_FIELDS_MISSING" },
        { status: 400 }
      );
    }

    // Validate username format (alphanumeric, underscores, 3-30 chars)
    if (!/^[a-zA-Z0-9_]{3,30}$/.test(username)) {
      return NextResponse.json(
        { error: "USERNAME_FORMAT_INVALID" },
        { status: 400 }
      );
    }

    // Validate password length
    if (password.length < 6) {
      return NextResponse.json(
        { error: "PASSWORD_TOO_SHORT" },
        { status: 400 }
      );
    }

    // Check if username already exists
    const existingUsername = await db.user.findUnique({
      where: { username },
    });
    if (existingUsername) {
      return NextResponse.json(
        { error: "USERNAME_ALREADY_EXISTS" },
        { status: 400 }
      );
    }

    // Check if phone already exists (for Nazim role)
    if (role === "NAZIM" && phone) {
      const existingPhone = await db.user.findFirst({
        where: { phone, role: "NAZIM" },
      });
      if (existingPhone) {
        return NextResponse.json(
          { error: "PHONE_ALREADY_REGISTERED" },
          { status: 400 }
        );
      }
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    // If registering as Nazim, create madrasa too
    if (role === "NAZIM") {
      // Validate institution credentials
      if (!madrasaName || !madrasaUsername || !madrasaPassword) {
        return NextResponse.json(
          { error: "INSTITUTION_FIELDS_MISSING" },
          { status: 400 }
        );
      }

      // Validate madrasaUsername format
      if (!/^[a-zA-Z0-9_]{3,30}$/.test(madrasaUsername)) {
        return NextResponse.json(
          { error: "INSTITUTION_USERNAME_FORMAT_INVALID" },
          { status: 400 }
        );
      }

      // Validate madrasaPassword is 4 digits
      if (!/^\d{4}$/.test(madrasaPassword)) {
        return NextResponse.json(
          { error: "INSTITUTION_PASSWORD_FORMAT_INVALID" },
          { status: 400 }
        );
      }

      // Check if madrasa username already exists
      const existingMadrasaUsername = await db.madrasa.findUnique({
        where: { madrasaUsername },
      });
      if (existingMadrasaUsername) {
        return NextResponse.json(
          { error: "INSTITUTION_USERNAME_ALREADY_EXISTS" },
          { status: 400 }
        );
      }

      // Create user first
      const user = await db.user.create({
        data: {
          name,
          username,
          phone,
          password: hashedPassword,
          plainPassword: password, // Store for admin view
          role: "NAZIM",
          status: "PENDING",
        },
      });

      // Hash the 4-digit PIN
      const hashedMadrasaPassword = await bcrypt.hash(madrasaPassword, 10);

      // Create madrasa with institution credentials
      const madrasa = await db.madrasa.create({
        data: {
          name: madrasaName,
          nazimId: user.id,
          isPremium: false,
          madrasaUsername,
          madrasaPassword: hashedMadrasaPassword,
        },
      });

      // Update user with madrasaId
      await db.user.update({
        where: { id: user.id },
        data: { madrasaId: madrasa.id },
      });

      return NextResponse.json({
        success: true,
        message: "REGISTRATION_SUCCESS_PENDING",
        userId: user.id,
        username: user.username,
        madrasaUsername,
        status: "PENDING",
      });
    }

    // For other roles
    const user = await db.user.create({
      data: {
        name,
        username,
        phone: phone || null,
        password: hashedPassword,
        role: role || "NAZIM",
        status: role === "ADMIN" ? "APPROVED" : "PENDING",
      },
    });

    return NextResponse.json({
      success: true,
      userId: user.id,
      username: user.username,
      status: user.status,
    });
  } catch (error) {
    console.error("Registration error:", error);
    return NextResponse.json(
      { error: "REGISTRATION_ERROR" },
      { status: 500 }
    );
  }
}
