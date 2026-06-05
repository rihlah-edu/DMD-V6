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

    // Just query parents — no auto-creation on read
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

// POST /api/parents - Auto-create parent accounts for students without parents
export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "غیر مجاز - پہلے لاگ ان کریں" }, { status: 401 });
    }

    if (user.role !== "NAZIM" && user.role !== "ADMIN") {
      return NextResponse.json({ error: "صرف ناظم یا ایڈمن والدین بنا سکتے ہیں" }, { status: 403 });
    }

    const body = await req.json();
    const { madrasaId, action } = body;

    if (!madrasaId) {
      return NextResponse.json({ error: "madrasaId ضروری ہے" }, { status: 400 });
    }

    if (action === "auto-create") {
      // Auto-create parent users for students that don't have one
      const studentsWithoutParent = await db.student.findMany({
        where: {
          madrasaId,
          isActive: true,
          parentLinks: { none: {} },
        },
        select: { id: true, name: true, fatherName: true, fatherWhatsapp: true, rollNumber: true, madrasaId: true },
      });

      let created = 0;
      for (const student of studentsWithoutParent) {
        try {
          const parentUsername = `p_${student.rollNumber.toLowerCase()}`;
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

          await db.parentStudent.create({
            data: {
              parentId: parentUser.id,
              studentId: student.id,
            },
          });
          created++;
        } catch {
          // Skip if username already exists or other error
        }
      }

      return NextResponse.json({ created, total: studentsWithoutParent.length });
    }

    return NextResponse.json({ error: "درست ایکشن فراہم کریں" }, { status: 400 });
  } catch (error) {
    console.error("Parents POST error:", error);
    return NextResponse.json({ error: "والدین بنانے میں مسئلہ" }, { status: 500 });
  }
}
