import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const madrasaId = searchParams.get("madrasaId");
    const type = searchParams.get("type") || "attendance"; // attendance | results
    const classId = searchParams.get("classId");
    const from = searchParams.get("from");
    const to = searchParams.get("to");

    if (!madrasaId || !classId || !from || !to) {
      return new NextResponse("Missing required parameters", { status: 400 });
    }

    const fromDate = new Date(from);
    const toDate = new Date(to);

    // Get madrasa info
    const madrasa = await db.madrasa.findUnique({
      where: { id: madrasaId },
      select: { name: true, address: true, city: true, phone: true },
    });

    // Get class info
    const classInfo = await db.class.findUnique({
      where: { id: classId },
      select: {
        name: true,
        teachers: { select: { teacher: { select: { name: true } } } },
        students: {
          where: { isActive: true },
          select: { id: true, name: true, rollNumber: true },
          orderBy: { rollNumber: "asc" },
        },
      },
    });

    if (!classInfo) {
      return new NextResponse("Class not found", { status: 404 });
    }

    const teacherNames = classInfo.teachers.map((t) => t.teacher.name).join(", ");
    const studentIds = classInfo.students.map((s) => s.id);
    const generatedOn = new Date().toLocaleDateString("ur-PK", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });

    const fromFormatted = fromDate.toLocaleDateString("ur-PK", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
    const toFormatted = toDate.toLocaleDateString("ur-PK", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });

    if (type === "attendance") {
      return generateAttendanceReport(
        madrasa,
        classInfo,
        teacherNames,
        studentIds,
        fromDate,
        toDate,
        fromFormatted,
        toFormatted,
        generatedOn
      );
    } else {
      return generateResultsReport(
        madrasa,
        classInfo,
        teacherNames,
        fromDate,
        toDate,
        fromFormatted,
        toFormatted,
        generatedOn
      );
    }
  } catch (error) {
    console.error("PDF report error:", error);
    return new NextResponse("Error generating report", { status: 500 });
  }
}

async function generateAttendanceReport(
  madrasa: { name: string; address: string | null; city: string | null; phone: string | null } | null,
  classInfo: { name: string; students: { id: string; name: string; rollNumber: string }[] },
  teacherNames: string,
  studentIds: string[],
  fromDate: Date,
  toDate: Date,
  fromFormatted: string,
  toFormatted: string,
  generatedOn: string
) {
  // Get attendance records
  const attendance = await db.attendance.findMany({
    where: {
      studentId: { in: studentIds },
      date: { gte: fromDate, lte: toDate },
    },
    select: {
      studentId: true,
      date: true,
      status: true,
    },
    orderBy: { date: "asc" },
  });

  // Group by student
  const studentAttendance: Record<
    string,
    { present: number; absent: number; leave: number; holiday: number; dates: Record<string, string> }
  > = {};
  for (const a of attendance) {
    if (!studentAttendance[a.studentId]) {
      studentAttendance[a.studentId] = { present: 0, absent: 0, leave: 0, holiday: 0, dates: {} };
    }
    const dateStr = new Date(a.date).toISOString().split("T")[0];
    studentAttendance[a.studentId].dates[dateStr] = a.status;
    if (a.status === "PRESENT") studentAttendance[a.studentId].present++;
    else if (a.status === "ABSENT") studentAttendance[a.studentId].absent++;
    else if (a.status === "LEAVE") studentAttendance[a.studentId].leave++;
    else if (a.status === "HOLIDAY") studentAttendance[a.studentId].holiday++;
  }

  // Build student rows
  const studentRows = classInfo.students
    .map((s) => {
      const att = studentAttendance[s.id] || { present: 0, absent: 0, leave: 0, holiday: 0 };
      const total = att.present + att.absent + att.leave;
      const pct = total > 0 ? Math.round((att.present / total) * 100) : 0;
      return `<tr>
        <td style="padding:8px;border:1px solid #ddd;text-align:center">${s.rollNumber}</td>
        <td style="padding:8px;border:1px solid #ddd">${s.name}</td>
        <td style="padding:8px;border:1px solid #ddd;text-align:center">${att.present}</td>
        <td style="padding:8px;border:1px solid #ddd;text-align:center">${att.absent}</td>
        <td style="padding:8px;border:1px solid #ddd;text-align:center">${att.leave}</td>
        <td style="padding:8px;border:1px solid #ddd;text-align:center;font-weight:bold;color:${pct >= 75 ? "#059669" : pct >= 50 ? "#d97706" : "#dc2626"}">${pct}%</td>
      </tr>`;
    })
    .join("");

  const html = `<!DOCTYPE html>
<html dir="rtl" lang="ur">
<head>
<meta charset="UTF-8">
<title>حاضری رپورٹ - ${classInfo.name}</title>
<style>
  @import url('https://fonts.googleapis.com/css2?family=Noto+Naskh+Arabic:wght@400;700&display=swap');
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: 'Noto Naskh Arabic', serif; direction: rtl; color: #1a1a1a; padding: 20px; font-size: 14px; }
  .header { text-align: center; margin-bottom: 20px; border-bottom: 3px double #059669; padding-bottom: 15px; }
  .header h1 { font-size: 22px; color: #059669; margin-bottom: 5px; }
  .header h2 { font-size: 18px; color: #333; margin-bottom: 5px; }
  .header p { font-size: 13px; color: #666; }
  .info-table { width: 100%; margin: 15px 0; border-collapse: collapse; }
  .info-table td { padding: 6px 12px; border: 1px solid #ddd; font-size: 13px; }
  .info-table .label { background: #f0fdf4; font-weight: bold; width: 25%; }
  table.data { width: 100%; border-collapse: collapse; margin-top: 15px; }
  table.data th { background: #059669; color: white; padding: 10px; font-size: 13px; border: 1px solid #047857; }
  table.data td { padding: 8px; border: 1px solid #ddd; font-size: 13px; }
  table.data tr:nth-child(even) { background: #f9fafb; }
  .footer { margin-top: 30px; text-align: center; font-size: 12px; color: #999; border-top: 1px solid #eee; padding-top: 10px; }
  .signatures { display: flex; justify-content: space-between; margin-top: 40px; }
  .signatures div { text-align: center; width: 200px; }
  .signatures .line { border-top: 1px solid #999; margin-top: 30px; padding-top: 5px; font-size: 12px; }
  @media print { body { padding: 0; } .no-print { display: none; } }
</style>
</head>
<body>
<div class="header">
  <h1>${madrasa?.name || "مدرسہ"}</h1>
  ${madrasa?.address ? `<p>${madrasa.address}${madrasa.city ? "، " + madrasa.city : ""}</p>` : ""}
  ${madrasa?.phone ? `<p dir="ltr" style="text-align:center">${madrasa.phone}</p>` : ""}
  <h2>حاضری رپورٹ</h2>
  <p>${fromFormatted} — ${toFormatted}</p>
</div>

<table class="info-table">
  <tr><td class="label">جماعت</td><td>${classInfo.name}</td><td class="label">اساتذہ</td><td>${teacherNames || "—"}</td></tr>
  <tr><td class="label">طلباء کی تعداد</td><td>${classInfo.students.length}</td><td class="label">تخلیق کی گئی</td><td>${generatedOn}</td></tr>
</table>

<table class="data">
  <thead>
    <tr>
      <th>رول نمبر</th>
      <th>نام</th>
      <th>حاضر</th>
      <th>غائب</th>
      <th>چھٹی</th>
      <th>فیصد</th>
    </tr>
  </thead>
  <tbody>
    ${studentRows}
  </tbody>
</table>

<div class="signatures">
  <div><div class="line">استاد کا دستخط</div></div>
  <div><div class="line">مہر</div></div>
  <div><div class="line">ناظم کا دستخط</div></div>
</div>

<div class="footer">
  <p>اللہ تعالیٰ علم و عمل میں برکتیں عطا فرمائیں ، آمین</p>
  <p style="margin-top:5px">ڈیجیٹل مکتب ڈائری</p>
</div>

<button class="no-print" onclick="window.print()" style="position:fixed;bottom:20px;left:20px;padding:10px 20px;background:#059669;color:white;border:none;border-radius:8px;cursor:pointer;font-size:14px;font-family:'Noto Naskh Arabic',serif;">پرنٹ کریں</button>
<script>window.onload = function() { setTimeout(function() { window.print(); }, 500); }</script>
</body>
</html>`;

  return new NextResponse(html, {
    headers: { "Content-Type": "text/html; charset=utf-8" },
  });
}

async function generateResultsReport(
  madrasa: { name: string; address: string | null; city: string | null; phone: string | null } | null,
  classInfo: { name: string; students: { id: string; name: string; rollNumber: string }[] },
  teacherNames: string,
  fromDate: Date,
  toDate: Date,
  fromFormatted: string,
  toFormatted: string,
  generatedOn: string
) {
  const studentIds = classInfo.students.map((s) => s.id);

  // Get exams in the period
  const exams = await db.exam.findMany({
    where: {
      madrasaId: classInfo.students[0]?.id ? undefined : undefined,
      date: { gte: fromDate, lte: toDate },
      classes: { some: { classId: classInfo.name ? undefined : undefined } },
    },
    select: {
      id: true,
      title: true,
      date: true,
      totalMarks: true,
      classes: { select: { classId: true } },
    },
    orderBy: { date: "desc" },
  });

  // Get exam classes to filter
  const examClasses = await db.examClass.findMany({
    select: { examId: true, classId: true },
  });
  const relevantExamIds = examClasses
    .filter((ec) => ec.classId === classInfo.name)
    .map((ec) => ec.examId);

  // If we can't match by classId string, try to get all exams for the madrasa
  const actualExams = relevantExamIds.length > 0
    ? exams.filter((e) => relevantExamIds.includes(e.id))
    : exams;

  // Get results for these exams
  const results = await db.result.findMany({
    where: {
      studentId: { in: studentIds },
      examId: { in: actualExams.map((e) => e.id) },
    },
    select: {
      studentId: true,
      examId: true,
      totalObtained: true,
      position: true,
      examinerNote: true,
      exam: { select: { title: true, totalMarks: true, date: true } },
    },
  });

  // Build student rows
  const studentRows = classInfo.students
    .map((s) => {
      const studentResults = results.filter((r) => r.studentId === s.id);
      if (studentResults.length === 0) return "";

      const resultCells = studentResults
        .map((r) => {
          const pct = r.exam.totalMarks > 0 ? Math.round((r.totalObtained / r.exam.totalMarks) * 100) : 0;
          const grade =
            pct >= 90 ? "A+" : pct >= 80 ? "A" : pct >= 70 ? "B" : pct >= 60 ? "C" : pct >= 50 ? "D" : "F";
          return `<td style="padding:8px;border:1px solid #ddd;text-align:center">${r.totalObtained}/${r.exam.totalMarks}</td>
          <td style="padding:8px;border:1px solid #ddd;text-align:center;font-weight:bold;color:${pct >= 60 ? "#059669" : "#dc2626"}">${grade} (${pct}%)</td>`;
        })
        .join("");

      return `<tr>
        <td style="padding:8px;border:1px solid #ddd;text-align:center">${s.rollNumber}</td>
        <td style="padding:8px;border:1px solid #ddd">${s.name}</td>
        ${resultCells}
      </tr>`;
    })
    .filter(Boolean)
    .join("");

  // Exam header columns
  const examHeaders = actualExams
    .map(
      (e) =>
        `<th colspan="2" style="padding:8px;text-align:center">${e.title}<br/><span style="font-weight:normal;font-size:11px">(${new Date(e.date).toLocaleDateString("ur-PK")})</span></th>`
    )
    .join("");
  const examSubHeaders = actualExams
    .map(
      () =>
        `<th style="padding:6px;font-size:12px">نمبرز</th><th style="padding:6px;font-size:12px">گریڈ</th>`
    )
    .join("");

  const html = `<!DOCTYPE html>
<html dir="rtl" lang="ur">
<head>
<meta charset="UTF-8">
<title>نتائج رپورٹ - ${classInfo.name}</title>
<style>
  @import url('https://fonts.googleapis.com/css2?family=Noto+Naskh+Arabic:wght@400;700&display=swap');
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: 'Noto Naskh Arabic', serif; direction: rtl; color: #1a1a1a; padding: 20px; font-size: 14px; }
  .header { text-align: center; margin-bottom: 20px; border-bottom: 3px double #059669; padding-bottom: 15px; }
  .header h1 { font-size: 22px; color: #059669; margin-bottom: 5px; }
  .header h2 { font-size: 18px; color: #333; margin-bottom: 5px; }
  .header p { font-size: 13px; color: #666; }
  .info-table { width: 100%; margin: 15px 0; border-collapse: collapse; }
  .info-table td { padding: 6px 12px; border: 1px solid #ddd; font-size: 13px; }
  .info-table .label { background: #f0fdf4; font-weight: bold; width: 25%; }
  table.data { width: 100%; border-collapse: collapse; margin-top: 15px; }
  table.data th { background: #059669; color: white; padding: 10px; font-size: 13px; border: 1px solid #047857; }
  table.data td { padding: 8px; border: 1px solid #ddd; font-size: 13px; }
  table.data tr:nth-child(even) { background: #f9fafb; }
  .footer { margin-top: 30px; text-align: center; font-size: 12px; color: #999; border-top: 1px solid #eee; padding-top: 10px; }
  .signatures { display: flex; justify-content: space-between; margin-top: 40px; }
  .signatures div { text-align: center; width: 200px; }
  .signatures .line { border-top: 1px solid #999; margin-top: 30px; padding-top: 5px; font-size: 12px; }
  @media print { body { padding: 0; } .no-print { display: none; } }
</style>
</head>
<body>
<div class="header">
  <h1>${madrasa?.name || "مدرسہ"}</h1>
  ${madrasa?.address ? `<p>${madrasa.address}${madrasa.city ? "، " + madrasa.city : ""}</p>` : ""}
  ${madrasa?.phone ? `<p dir="ltr" style="text-align:center">${madrasa.phone}</p>` : ""}
  <h2>نتائج رپورٹ</h2>
  <p>${fromFormatted} — ${toFormatted}</p>
</div>

<table class="info-table">
  <tr><td class="label">جماعت</td><td>${classInfo.name}</td><td class="label">اساتذہ</td><td>${teacherNames || "—"}</td></tr>
  <tr><td class="label">طلباء کی تعداد</td><td>${classInfo.students.length}</td><td class="label">تخلیق کی گئی</td><td>${generatedOn}</td></tr>
</table>

<table class="data">
  <thead>
    <tr>
      <th rowspan="2">رول نمبر</th>
      <th rowspan="2">نام</th>
      ${examHeaders}
    </tr>
    <tr>
      ${examSubHeaders}
    </tr>
  </thead>
  <tbody>
    ${studentRows || '<tr><td colspan="4" style="text-align:center;padding:20px;color:#999">کوئی نتیجہ نہیں ملا</td></tr>'}
  </tbody>
</table>

<div class="signatures">
  <div><div class="line">استاد کا دستخط</div></div>
  <div><div class="line">مہر</div></div>
  <div><div class="line">ناظم کا دستخط</div></div>
</div>

<div class="footer">
  <p>اللہ تعالیٰ علم و عمل میں برکتیں عطا فرمائیں ، آمین</p>
  <p style="margin-top:5px">ڈیجیٹل مکتب ڈائری</p>
</div>

<button class="no-print" onclick="window.print()" style="position:fixed;bottom:20px;left:20px;padding:10px 20px;background:#059669;color:white;border:none;border-radius:8px;cursor:pointer;font-size:14px;font-family:'Noto Naskh Arabic',serif;">پرنٹ کریں</button>
<script>window.onload = function() { setTimeout(function() { window.print(); }, 500); }</script>
</body>
</html>`;

  return new NextResponse(html, {
    headers: { "Content-Type": "text/html; charset=utf-8" },
  });
}
