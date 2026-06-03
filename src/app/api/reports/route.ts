import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";

// GET /api/reports - Generate comprehensive student or class report
export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "غیر مجاز - پہلے لاگ ان کریں" }, { status: 401 });
    }

    const studentId = req.nextUrl.searchParams.get("studentId");
    const classId = req.nextUrl.searchParams.get("classId");
    const type = req.nextUrl.searchParams.get("type") || "monthly"; // weekly | monthly | yearly
    const from = req.nextUrl.searchParams.get("from");
    const to = req.nextUrl.searchParams.get("to");

    // ── Class Report ──
    if (classId && !studentId) {
      return await handleClassReport(classId, type, from, to);
    }

    // ── Individual Student Report ──
    if (!studentId) {
      return NextResponse.json({ error: "studentId یا classId ضروری ہے" }, { status: 400 });
    }

    const student = await db.student.findUnique({
      where: { id: studentId },
      include: {
        currentClass: {
          include: {
            teachers: {
              include: {
                teacher: { select: { id: true, name: true } },
              },
            },
          },
        },
        madrasa: { select: { id: true, name: true, address: true, city: true, phone: true } },
      },
    });

    if (!student) {
      return NextResponse.json({ error: "طالب علم نہیں ملا" }, { status: 404 });
    }

    // Get teacher names for the student's class
    const teacherNames = student.currentClass?.teachers?.map((tc) => tc.teacher.name) || [];

    // Determine date range
    let dateFrom: Date;
    let dateTo: Date = new Date();

    if (from && to) {
      dateFrom = new Date(from);
      dateTo = new Date(to);
    } else if (type === "weekly") {
      dateFrom = new Date();
      dateFrom.setDate(dateFrom.getDate() - 7);
    } else if (type === "yearly") {
      dateFrom = new Date();
      dateFrom.setDate(dateFrom.getDate() - 365);
    } else {
      dateFrom = new Date();
      dateFrom.setMonth(dateFrom.getMonth() - 1);
    }

    // ── Get attendance records ──
    const attendanceRecords = await db.attendance.findMany({
      where: {
        studentId,
        date: { gte: dateFrom, lte: dateTo },
      },
    });

    const nonHolidayAttendance = attendanceRecords.filter((a) => a.status !== "HOLIDAY");
    const attendanceStats = {
      total: attendanceRecords.length,
      present: attendanceRecords.filter((a) => a.status === "PRESENT").length,
      absent: attendanceRecords.filter((a) => a.status === "ABSENT").length,
      leave: attendanceRecords.filter((a) => a.status === "LEAVE").length,
      holiday: attendanceRecords.filter((a) => a.status === "HOLIDAY").length,
      workingDays: nonHolidayAttendance.length,
      percentage: nonHolidayAttendance.length > 0
        ? Math.round(
            (attendanceRecords.filter((a) => a.status === "PRESENT").length /
              nonHolidayAttendance.length) * 100
          ) || 0
        : 0,
    };

    // ── Get diary entries ──
    const diaryEntries = await db.diary.findMany({
      where: {
        studentId,
        date: { gte: dateFrom, lte: dateTo },
        isHoliday: false,
      },
      include: {
        manzilEntries: true,
      },
      orderBy: { date: "asc" },
    });

    // ── Fetch surah names for sabaq entries ──
    const sabaqSurahIds = [...new Set(
      diaryEntries
        .map((d) => d.sabaqSurahId)
        .filter((id): id is number => id != null)
    )];

    const surahMap = new Map<number, { nameUrdu: string; totalAyat: number }>();
    if (sabaqSurahIds.length > 0) {
      const surahs = await db.surah.findMany({
        where: { id: { in: sabaqSurahIds } },
        select: { id: true, nameUrdu: true, totalAyat: true },
      });
      for (const s of surahs) {
        surahMap.set(s.id, { nameUrdu: s.nameUrdu, totalAyat: s.totalAyat });
      }
    }

    // ── Fetch parah names for manzil entries ──
    const allManzilEntries = diaryEntries.flatMap((d) => d.manzilEntries);
    const manzilParahIds = [...new Set(allManzilEntries.map((m) => m.parahId))];

    const parahMap = new Map<number, string>();
    if (manzilParahIds.length > 0) {
      const parahs = await db.parah.findMany({
        where: { id: { in: manzilParahIds } },
        select: { id: true, name: true },
      });
      for (const p of parahs) {
        parahMap.set(p.id, p.name);
      }
    }

    // ── Calculate complete work days (days where sabaq, sabqi, AND manzil were all done) ──
    const completeWorkDays = diaryEntries.filter((d) =>
      d.sabaqSurahId != null && d.sabqiDelivered && d.manzilEntries.length > 0
    ).length;

    // ── Calculate total sabaq ayahs ──
    let totalSabaqAyahs = 0;
    const completedSurahNames: string[] = [];

    // Track covered ayahs per surah
    const surahCoverage = new Map<number, Set<number>>();

    for (const entry of diaryEntries) {
      if (entry.sabaqSurahId && entry.sabaqAyatFrom && entry.sabaqAyatTo) {
        const ayahsCount = entry.sabaqAyatTo - entry.sabaqAyatFrom + 1;
        totalSabaqAyahs += ayahsCount;

        if (!surahCoverage.has(entry.sabaqSurahId)) {
          surahCoverage.set(entry.sabaqSurahId, new Set());
        }
        const coverage = surahCoverage.get(entry.sabaqSurahId)!;
        for (let i = entry.sabaqAyatFrom; i <= entry.sabaqAyatTo; i++) {
          coverage.add(i);
        }
      }
    }

    // Check for fully completed surahs
    for (const [surahId, coverage] of surahCoverage) {
      const surahInfo = surahMap.get(surahId);
      if (surahInfo && coverage.size >= surahInfo.totalAyat) {
        completedSurahNames.push(`سورة ${surahInfo.nameUrdu}`);
      }
    }

    // ── Calculate total manzil ──
    let totalManzilParas = 0;
    for (const m of allManzilEntries) {
      totalManzilParas += m.isHalf ? 0.5 : 1;
    }
    const manzilParahNames = manzilParahIds.map(id => parahMap.get(id) || "").filter(Boolean);

    // ── Get teacher's comments (notes) from diary ──
    const teacherComments = diaryEntries
      .filter((d) => d.note && d.note.trim())
      .map((d) => ({
        date: d.date.toISOString(),
        note: d.note!,
      }));

    // ── Sabaq quality summary ──
    const sabaqSummary = {
      totalEntries: diaryEntries.filter((d) => d.sabaqSurahId != null).length,
      totalAyahs: totalSabaqAyahs,
      completedSurahs: completedSurahNames,
      totalErrors: diaryEntries.reduce((sum, d) => sum + d.sabaqErrors, 0),
      avgErrors: diaryEntries.length > 0
        ? Math.round(diaryEntries.reduce((sum, d) => sum + d.sabaqErrors, 0) / diaryEntries.length * 10) / 10
        : 0,
      qualityBreakdown: {
        AALA: diaryEntries.filter((d) => d.sabaqQuality === "AALA").length,
        BEHTAR: diaryEntries.filter((d) => d.sabaqQuality === "BEHTAR").length,
        KAMZOR: diaryEntries.filter((d) => d.sabaqQuality === "KAMZOR").length,
      },
    };

    // ── Sabqi summary ──
    const sabqiSummary = {
      totalDelivered: diaryEntries.filter((d) => d.sabqiDelivered).length,
      totalNotDelivered: diaryEntries.filter((d) => !d.sabqiDelivered).length,
      totalErrors: diaryEntries.reduce((sum, d) => sum + d.sabqiErrors, 0),
      qualityBreakdown: {
        AALA: diaryEntries.filter((d) => d.sabqiQuality === "AALA").length,
        BEHTAR: diaryEntries.filter((d) => d.sabqiQuality === "BEHTAR").length,
        KAMZOR: diaryEntries.filter((d) => d.sabqiQuality === "KAMZOR").length,
      },
    };

    // ── Manzil summary ──
    const manzilSummary = {
      totalEntries: allManzilEntries.length,
      totalParas: totalManzilParas,
      fullParas: allManzilEntries.filter((m) => !m.isHalf).length,
      halfParas: allManzilEntries.filter((m) => m.isHalf).length,
      parahNames: manzilParahNames,
      totalErrors: allManzilEntries.reduce((sum, m) => sum + m.errors, 0),
      qualityBreakdown: {
        AALA: allManzilEntries.filter((m) => m.quality === "AALA").length,
        BEHTAR: allManzilEntries.filter((m) => m.quality === "BEHTAR").length,
        KAMZOR: allManzilEntries.filter((m) => m.quality === "KAMZOR").length,
      },
    };

    // ── Get exam results with full details ──
    const examResults = await db.result.findMany({
      where: {
        studentId,
        exam: {
          date: { gte: dateFrom, lte: dateTo },
        },
      },
      include: {
        exam: { select: { id: true, title: true, totalMarks: true, date: true } },
        marks: {
          include: {
            category: { select: { id: true, name: true, totalMarks: true } },
          },
        },
      },
    });

    // Calculate grade for each exam result
    const examResultsWithGrade = examResults.map((result) => {
      const totalMarks = result.exam.totalMarks;
      const obtained = result.totalObtained;
      const percentage = totalMarks > 0 ? Math.round((obtained / totalMarks) * 100) : 0;

      let grade = "";
      if (percentage >= 90) grade = "اعلیٰ (A+)";
      else if (percentage >= 80) grade = "بہت اچھا (A)";
      else if (percentage >= 70) grade = "اچھا (B)";
      else if (percentage >= 60) grade = "درمیانہ (C)";
      else if (percentage >= 50) grade = "مقبول (D)";
      else grade = "ناکام (F)";

      return {
        id: result.id,
        examTitle: result.exam.title,
        examDate: result.exam.date.toISOString(),
        totalMarks,
        totalObtained: obtained,
        percentage,
        grade,
        examinerNote: result.examinerNote,
      };
    });

    // ── Build final report ──
    const report = {
      student: {
        id: student.id,
        name: student.name,
        fatherName: student.fatherName,
        rollNumber: student.rollNumber,
        currentClass: student.currentClass ? { id: student.currentClass.id, name: student.currentClass.name } : null,
        teacherNames,
        madrasa: student.madrasa,
      },
      period: { type, from: dateFrom.toISOString(), to: dateTo.toISOString() },
      attendance: attendanceStats,
      completeWorkDays,
      sabaq: sabaqSummary,
      sabqi: sabqiSummary,
      manzil: manzilSummary,
      teacherComments,
      examResults: examResultsWithGrade,
      diaryEntries: diaryEntries.map((d) => ({
        id: d.id,
        date: d.date.toISOString(),
        sabaqSurahId: d.sabaqSurahId,
        sabaqAyatFrom: d.sabaqAyatFrom,
        sabaqAyatTo: d.sabaqAyatTo,
        sabaqErrors: d.sabaqErrors,
        sabaqQuality: d.sabaqQuality,
        sabqiDelivered: d.sabqiDelivered,
        sabqiErrors: d.sabqiErrors,
        sabqiQuality: d.sabqiQuality,
        note: d.note,
        manzilEntries: d.manzilEntries,
      })),
    };

    return NextResponse.json({ report });
  } catch (error) {
    console.error("Report GET error:", error);
    return NextResponse.json({ error: "رپورٹ بنانے میں مسئلہ" }, { status: 500 });
  }
}

// ═══════════════════════════════════════════════════════════════
// CLASS REPORT HANDLER
// ═══════════════════════════════════════════════════════════════
async function handleClassReport(
  classId: string,
  type: string,
  from: string | null,
  to: string | null
) {
  // ── Fetch class with teachers ──
  const classData = await db.class.findUnique({
    where: { id: classId },
    include: {
      teachers: {
        include: {
          teacher: { select: { id: true, name: true } },
        },
      },
      madrasa: { select: { id: true, name: true, address: true, city: true, phone: true } },
    },
  });

  if (!classData) {
    return NextResponse.json({ error: "کلاس نہیں ملی" }, { status: 404 });
  }

  const teacherNames = classData.teachers.map((tc) => tc.teacher.name);

  // ── Fetch active students in the class ──
  const students = await db.student.findMany({
    where: { currentClassId: classId, isActive: true },
    select: { id: true },
  });

  const studentIds = students.map((s) => s.id);
  const studentCount = studentIds.length;

  // ── Determine date range ──
  let dateFrom: Date;
  let dateTo: Date = new Date();

  if (from && to) {
    dateFrom = new Date(from);
    dateTo = new Date(to);
  } else if (type === "weekly") {
    dateFrom = new Date();
    dateFrom.setDate(dateFrom.getDate() - 7);
  } else if (type === "yearly") {
    dateFrom = new Date();
    dateFrom.setDate(dateFrom.getDate() - 365);
  } else {
    dateFrom = new Date();
    dateFrom.setMonth(dateFrom.getMonth() - 1);
  }

  // ── Attendance calculation ──
  const attendanceRecords = await db.attendance.findMany({
    where: {
      classId,
      date: { gte: dateFrom, lte: dateTo },
    },
  });

  // Working days = unique dates that are NOT HOLIDAY
  const allDates = new Set(attendanceRecords.map((a) => a.date.toISOString().split("T")[0]));
  const holidayDates = new Set(
    attendanceRecords.filter((a) => a.status === "HOLIDAY").map((a) => a.date.toISOString().split("T")[0])
  );
  const totalWorkingDays = allDates.size - holidayDates.size;

  const totalPresent = attendanceRecords.filter((a) => a.status === "PRESENT").length;
  const totalAbsent = attendanceRecords.filter((a) => a.status === "ABSENT").length;
  const totalLeave = attendanceRecords.filter((a) => a.status === "LEAVE").length;
  const totalHoliday = attendanceRecords.filter((a) => a.status === "HOLIDAY").length;

  // Attendance ratio: total present / (working days * student count) * 100
  const totalPossibleAttendance = totalWorkingDays * studentCount;
  const attendancePercentage = totalPossibleAttendance > 0
    ? Math.round((totalPresent / totalPossibleAttendance) * 100)
    : 0;

  // ── Work completion calculation ──
  const diaryEntries = await db.diary.findMany({
    where: {
      classId,
      date: { gte: dateFrom, lte: dateTo },
      isHoliday: false,
    },
    include: {
      manzilEntries: true,
    },
  });

  // Total present days across all students (from attendance)
  const presentDaysPerStudent = new Map<string, number>();
  for (const a of attendanceRecords.filter((a) => a.status === "PRESENT")) {
    const count = presentDaysPerStudent.get(a.studentId) || 0;
    presentDaysPerStudent.set(a.studentId, count + 1);
  }
  const totalPresentDays = Array.from(presentDaysPerStudent.values()).reduce((s, v) => s + v, 0);

  // Complete work days: days where a student had sabaq + sabqi + manzil all done
  const completeWorkDaysPerStudent = new Map<string, number>();
  for (const d of diaryEntries) {
    const isComplete = d.sabaqSurahId != null && d.sabqiDelivered && d.manzilEntries.length > 0;
    if (isComplete) {
      const count = completeWorkDaysPerStudent.get(d.studentId) || 0;
      completeWorkDaysPerStudent.set(d.studentId, count + 1);
    }
  }
  const totalCompleteWorkDays = Array.from(completeWorkDaysPerStudent.values()).reduce((s, v) => s + v, 0);

  const workCompletionPercentage = totalPresentDays > 0
    ? Math.round((totalCompleteWorkDays / totalPresentDays) * 100)
    : 0;

  // ── Exam grades calculation ──
  // Find exams that include this class in the date range
  const examClasses = await db.examClass.findMany({
    where: { classId },
    include: {
      exam: {
        select: { id: true, title: true, totalMarks: true, date: true },
      },
    },
  });

  const examsInRange = examClasses
    .map((ec) => ec.exam)
    .filter((e) => new Date(e.date) >= dateFrom && new Date(e.date) <= dateTo);

  const examGrades: {
    examTitle: string;
    examDate: string;
    totalStudents: number;
    gradeBreakdown: Record<string, number>;
  }[] = [];

  for (const exam of examsInRange) {
    const results = await db.result.findMany({
      where: {
        examId: exam.id,
        studentId: { in: studentIds },
      },
    });

    const gradeBreakdown: Record<string, number> = {
      "A+": 0, "A": 0, "B": 0, "C": 0, "D": 0, "F": 0,
    };

    for (const r of results) {
      const pct = exam.totalMarks > 0 ? Math.round((r.totalObtained / exam.totalMarks) * 100) : 0;
      let grade = "F";
      if (pct >= 90) grade = "A+";
      else if (pct >= 80) grade = "A";
      else if (pct >= 70) grade = "B";
      else if (pct >= 60) grade = "C";
      else if (pct >= 50) grade = "D";
      gradeBreakdown[grade] = (gradeBreakdown[grade] || 0) + 1;
    }

    examGrades.push({
      examTitle: exam.title,
      examDate: exam.date.toISOString(),
      totalStudents: results.length,
      gradeBreakdown,
    });
  }

  // ── Build class report ──
  const classReport = {
    className: classData.name,
    teacherNames,
    studentCount,
    attendance: {
      totalWorkingDays,
      totalPresent,
      totalAbsent,
      totalLeave,
      totalHoliday,
      percentage: attendancePercentage,
    },
    workCompletion: {
      totalPresentDays,
      completeWorkDays: totalCompleteWorkDays,
      percentage: workCompletionPercentage,
    },
    examGrades,
    madrasa: classData.madrasa,
    period: { type, from: dateFrom.toISOString(), to: dateTo.toISOString() },
  };

  return NextResponse.json({ classReport });
}
