import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";
import bcrypt from "bcryptjs";

// GET /api/parents - List parents for a madrasa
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

    // ── Auto-create parent users for students that don't have one ──
    // This ensures the NAZIM can always see parents for announcements
    const studentsWithoutParent = await db.student.findMany({
      where: {
        madrasaId,
        isActive: true,
        parentLinks: { none: {} },
      },
      select: { id: true, name: true, fatherName: true, fatherWhatsapp: true, rollNumber: true, madrasaId: true },
    });

    for (const student of studentsWithoutParent) {
      try {
        // Generate a parent username based on student roll number
        const parentUsername = `p_${student.rollNumber.toLowerCase()}`;
        // Generate a 6-digit password from father's phone or roll number
        const phone = student.fatherWhatsapp?.replace(/\D/g, "") || "";
        const parentPassword = phone.length >= 6 ? phone.slice(0, 6) : student.rollNumber.slice(-6).padStart(6, "0");

        const hashedPassword = await bcrypt.hash(parentPassword, 10);

        const parentUser = await db.user.create({
          data: {
            name: student.fatherName || `والد ${student.name}`,
            username: parentUsername,
            phone: student.fatherWhatsapp || null,
            password: hashedPassword,
            plainPassword: parentPassword,
            role: "PARENT",
            status: "APPROVED",
            madrasaId: student.madrasaId,
          },
        });

        // Link parent to student
        await db.parentStudent.create({
          data: {
            parentId: parentUser.id,
            studentId: student.id,
          },
        });
      } catch {
        // Skip if username already exists or other error
      }
    }

    const parents = await db.user.findMany({
      where: {
        role: "PARENT",
        madrasaId,
        status: { not: "REVOKED" },
      },
      include: {
        parentChildren: {
          include: {
            student: {
              select: { id: true, name: true, fatherName: true },
            },
          },
        },
      },
      orderBy: { name: "asc" },
    });

    // Remove sensitive data, only return id, name, and children info
    const safeParents = parents.map(({ password, plainPassword, ...rest }) => ({
      ...rest,
      plainPassword: (user.role === "NAZIM" || user.role === "ADMIN") ? plainPassword : null,
      children: rest.parentChildren.map((pc) => pc.student),
    }));

    return NextResponse.json({ parents: safeParents });
  } catch (error) {
    console.error("Parents GET error:", error);
    return NextResponse.json({ error: "والدین لوڈ کرنے میں مسئلہ" }, { status: 500 });
  }
}
