import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const madrasaId = searchParams.get("madrasaId");

    if (!madrasaId) {
      return NextResponse.json({ activities: [] });
    }

    const activities: Array<{
      id: string;
      type: "STUDENT_ADDED" | "ATTENDANCE_MARKED" | "EXAM_CREATED" | "ANNOUNCEMENT" | "CLASS_CREATED" | "TEACHER_ADDED";
      title: string;
      description?: string;
      timestamp: string;
    }> = [];

    // Recent students (last 7 days)
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

    const recentStudents = await db.student.findMany({
      where: { madrasaId, createdAt: { gte: sevenDaysAgo } },
      orderBy: { createdAt: "desc" },
      take: 5,
      select: { id: true, name: true, createdAt: true, currentClass: { select: { name: true } } },
    });

    recentStudents.forEach((s) => {
      activities.push({
        id: `student-${s.id}`,
        type: "STUDENT_ADDED",
        title: `طالب علم شامل: ${s.name}`,
        description: s.currentClass?.name,
        timestamp: s.createdAt.toISOString(),
      });
    });

    // Recent exams
    const recentExams = await db.exam.findMany({
      where: { madrasaId, createdAt: { gte: sevenDaysAgo } },
      orderBy: { createdAt: "desc" },
      take: 5,
      select: { id: true, title: true, createdAt: true },
    });

    recentExams.forEach((e) => {
      activities.push({
        id: `exam-${e.id}`,
        type: "EXAM_CREATED",
        title: `نیا امتحان: ${e.title}`,
        timestamp: e.createdAt.toISOString(),
      });
    });

    // Recent announcements
    const recentAnnouncements = await db.announcement.findMany({
      where: { madrasaId, createdAt: { gte: sevenDaysAgo } },
      orderBy: { createdAt: "desc" },
      take: 5,
      select: { id: true, title: true, createdAt: true },
    });

    recentAnnouncements.forEach((a) => {
      activities.push({
        id: `announcement-${a.id}`,
        type: "ANNOUNCEMENT",
        title: `اعلان: ${a.title}`,
        timestamp: a.createdAt.toISOString(),
      });
    });

    // Recent classes
    const recentClasses = await db.class.findMany({
      where: { madrasaId, createdAt: { gte: sevenDaysAgo } },
      orderBy: { createdAt: "desc" },
      take: 5,
      select: { id: true, name: true, createdAt: true },
    });

    recentClasses.forEach((c) => {
      activities.push({
        id: `class-${c.id}`,
        type: "CLASS_CREATED",
        title: `نئی کلاس: ${c.name}`,
        timestamp: c.createdAt.toISOString(),
      });
    });

    // Recent teachers (users with USTAD role in this madrasa)
    const recentTeachers = await db.user.findMany({
      where: { madrasaId, role: "USTAD", createdAt: { gte: sevenDaysAgo } },
      orderBy: { createdAt: "desc" },
      take: 5,
      select: { id: true, name: true, createdAt: true },
    });

    recentTeachers.forEach((t) => {
      activities.push({
        id: `teacher-${t.id}`,
        type: "TEACHER_ADDED",
        title: `نیا استاد: ${t.name}`,
        timestamp: t.createdAt.toISOString(),
      });
    });

    // Recent attendance records (group by date)
    const classIds = (await db.class.findMany({ where: { madrasaId }, select: { id: true } })).map(c => c.id);

    if (classIds.length > 0) {
      const recentAttendance = await db.attendance.groupBy({
        by: ["date"],
        where: { classId: { in: classIds }, date: { gte: sevenDaysAgo } },
        orderBy: { date: "desc" },
        _count: { id: true },
        take: 5,
      });

      recentAttendance.forEach((a) => {
        activities.push({
          id: `attendance-${a.date.toISOString()}`,
          type: "ATTENDANCE_MARKED",
          title: `حاضری: ${a._count.id} طلباء`,
          timestamp: a.date.toISOString(),
        });
      });
    }

    // Sort all activities by timestamp, most recent first
    activities.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

    // Limit to 20
    return NextResponse.json({ activities: activities.slice(0, 20) });
  } catch (error) {
    console.error("Activities API error:", error);
    return NextResponse.json({ activities: [] });
  }
}
