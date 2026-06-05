import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const madrasaId = searchParams.get("madrasaId");
    const q = searchParams.get("q")?.trim() || "";

    if (!madrasaId || !q || q.length < 2) {
      return NextResponse.json({ results: [] });
    }

    const limit = 5;
    const results: {
      type: "student" | "teacher" | "class" | "exam" | "announcement";
      id: string;
      name: string;
      subtitle: string;
    }[] = [];

    // Search students
    const students = await db.student.findMany({
      where: {
        madrasaId,
        isActive: true,
        OR: [
          { name: { contains: q } },
          { fatherName: { contains: q } },
          { rollNumber: { contains: q } },
        ],
      },
      select: {
        id: true,
        name: true,
        fatherName: true,
        currentClass: { select: { name: true } },
      },
      take: limit,
    });
    for (const s of students) {
      results.push({
        type: "student",
        id: s.id,
        name: s.name,
        subtitle: s.currentClass?.name || s.fatherName,
      });
    }

    // Search teachers
    const teachers = await db.user.findMany({
      where: {
        madrasaId,
        role: "USTAD",
        OR: [{ name: { contains: q } }],
      },
      select: {
        id: true,
        name: true,
        teacherClasses: {
          select: {
            class: { select: { name: true } },
          },
          take: 2,
        },
      },
      take: limit,
    });
    for (const t of teachers) {
      results.push({
        type: "teacher",
        id: t.id,
        name: t.name || "",
        subtitle: t.teacherClasses.map((tc) => tc.class.name).join(", ") || "",
      });
    }

    // Search classes
    const classes = await db.class.findMany({
      where: {
        madrasaId,
        name: { contains: q },
      },
      select: {
        id: true,
        name: true,
        _count: { select: { students: { where: { isActive: true } } } },
      },
      take: limit,
    });
    for (const c of classes) {
      results.push({
        type: "class",
        id: c.id,
        name: c.name,
        subtitle: `${c._count.students} students`,
      });
    }

    // Search exams
    const exams = await db.exam.findMany({
      where: {
        madrasaId,
        title: { contains: q },
      },
      select: {
        id: true,
        title: true,
        date: true,
      },
      take: limit,
    });
    for (const e of exams) {
      results.push({
        type: "exam",
        id: e.id,
        name: e.title,
        subtitle: new Date(e.date).toLocaleDateString(),
      });
    }

    // Search announcements
    const announcements = await db.announcement.findMany({
      where: {
        madrasaId,
        title: { contains: q },
      },
      select: {
        id: true,
        title: true,
        createdAt: true,
      },
      take: limit,
    });
    for (const a of announcements) {
      results.push({
        type: "announcement",
        id: a.id,
        name: a.title,
        subtitle: new Date(a.createdAt).toLocaleDateString(),
      });
    }

    return NextResponse.json({ results });
  } catch (error) {
    console.error("Search API error:", error);
    return NextResponse.json({ results: [] }, { status: 500 });
  }
}
