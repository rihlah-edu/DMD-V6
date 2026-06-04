"use client";

import { useState, useEffect, useCallback } from "react";
import { useSession } from "next-auth/react";
import { useAppStore } from "@/lib/store";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import {
  Trophy,
  Medal,
  Award,
  Printer,
  Loader2,
  CheckCircle,
  FileCheck,
  ClipboardList,
  MessageSquare,
  TrendingUp,
} from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { useTranslation } from "@/lib/i18n";
import { cachedFetch, queuedFetch } from "@/lib/data-cache";

// ─── Urdu font style helper ──────────────────────────────────
const urdu = { fontFamily: "var(--urdu-font-family)" } as const;

// ─── Session user type ───────────────────────────────────────
interface SessionUser {
  id?: string;
  name?: string;
  email?: string;
  role?: string;
  status?: string;
  isPremium?: boolean;
  madrasaId?: string;
  madrasaName?: string;
  madrasaIsPremium?: boolean;
}

// ─── Data types ──────────────────────────────────────────────
interface CategoryInfo {
  id: string;
  name: string;
  totalMarks: number;
}

interface ExamClassInfo {
  id: string;
  classId: string;
  class: { id: string; name: string };
}

interface ExamOption {
  id: string;
  title: string;
  totalMarks: number;
  date: string;
  categories: CategoryInfo[];
  classes: ExamClassInfo[];
  examiners?: any[];
}

interface StudentInfo {
  id: string;
  name: string;
  fatherName: string;
  currentClassId: string;
}

interface ResultMarkInfo {
  categoryId: string;
  obtained: number;
  category: { id: string; name: string; totalMarks: number };
}

interface ResultInfo {
  id: string;
  examId: string;
  studentId: string;
  totalObtained: number;
  examinerNote?: string;
  student: { id: string; name: string; fatherName: string; currentClassId: string };
  marks: ResultMarkInfo[];
}

// ═══════════════════════════════════════════════════════════════
// POSITION BADGE
// ═══════════════════════════════════════════════════════════════
function PositionBadge({ position }: { position: number }) {
  const { t, isUrdu } = useTranslation();
  if (position === 1) {
    return (
      <div className="flex items-center gap-1.5">
        <div className="w-7 h-7 rounded-full bg-amber-400 flex items-center justify-center">
          <Trophy className="h-4 w-4 text-white" />
        </div>
      </div>
    );
  }
  if (position === 2) {
    return (
      <div className="flex items-center gap-1.5">
        <div className="w-7 h-7 rounded-full bg-gray-400 flex items-center justify-center">
          <Medal className="h-4 w-4 text-white" />
        </div>
      </div>
    );
  }
  if (position === 3) {
    return (
      <div className="flex items-center gap-1.5">
        <div className="w-7 h-7 rounded-full bg-orange-600 flex items-center justify-center">
          <Award className="h-4 w-4 text-white" />
        </div>
      </div>
    );
  }
  return (
    <span className="font-medium text-muted-foreground" style={isUrdu ? urdu : undefined}>
      {position}
    </span>
  );
}

// ═══════════════════════════════════════════════════════════════
// PERCENTAGE DISPLAY
// ═══════════════════════════════════════════════════════════════
function PercentageDisplay({
  obtained,
  total,
}: {
  obtained: number;
  total: number;
}) {
  const pct = total > 0 ? Math.round((obtained / total) * 100) : 0;
  const color =
    pct >= 80
      ? "text-emerald-600 dark:text-emerald-400"
      : pct >= 60
        ? "text-amber-600 dark:text-amber-400"
        : "text-red-600 dark:text-red-400";
  return <span className={`font-bold ${color}`}>{pct}%</span>;
}

// ═══════════════════════════════════════════════════════════════
// RESULTS COMPONENT
// ═══════════════════════════════════════════════════════════════
export default function Results() {
  const { data: session } = useSession();
  const user = session?.user as SessionUser | undefined;
  const madrasaId = user?.madrasaId || "";
  const role = user?.role || "";
  const userId = user?.id || "";
  const { t, dir, isUrdu } = useTranslation();

  // ── State ──
  const [exams, setExams] = useState<ExamOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedExamId, setSelectedExamId] = useState("");
  const [selectedClassId, setSelectedClassId] = useState("");

  // ── Exam detail ──
  const [examDetail, setExamDetail] = useState<any>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  // ── Students & Results ──
  const [students, setStudents] = useState<StudentInfo[]>([]);
  const [results, setResults] = useState<ResultInfo[]>([]);

  // ── Mumtahin marks entry ──
  const [studentMarks, setStudentMarks] = useState<
    Record<string, Record<string, number>>
  >({});
  const [studentNotes, setStudentNotes] = useState<Record<string, string>>({});
  const [classNote, setClassNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submittedStudents, setSubmittedStudents] = useState<Set<string>>(
    new Set()
  );

  // ── Fetch exams ──
  const fetchExams = useCallback(async () => {
    if (!madrasaId) {
      setLoading(false);
      return;
    }
    try {
      const { data } = await cachedFetch<{ exams: ExamOption[] }>(
        `/api/exams?madrasaId=${madrasaId}&isActive=true`,
        { madrasaId }
      );

      let examList = data?.exams || [];

      // If MUMTAHIN, filter to only assigned and active exams
      if (role === "MUMTAHIN") {
        examList = examList.filter((e: any) =>
          (e.examiners || []).some(
            (ex: any) => ex.userId === userId && ex.isActive !== false
          )
        );
      }

      setExams(examList);
    } catch {
      toast({
        title: t("results.loadError"),
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  }, [madrasaId, role, userId]);

  useEffect(() => {
    fetchExams();
  }, [fetchExams]);

  // ── When exam changes, load detail ──
  useEffect(() => {
    if (!selectedExamId) {
      setExamDetail(null);
      setStudents([]);
      setResults([]);
      setSelectedClassId("");
      return;
    }

    const fetchDetail = async () => {
      setDetailLoading(true);
      try {
        const { data } = await cachedFetch<{ exam: any }>(`/api/exams/${selectedExamId}`, { madrasaId });
        setExamDetail(data?.exam);

        // Set default class selection
        const examClasses = data.exam?.classes || [];
        if (examClasses.length > 0 && !selectedClassId) {
          // For MUMTAHIN, auto-select first assigned class
          if (role === "MUMTAHIN") {
            const examiner = (data.exam?.examiners || []).find(
              (ex: any) => ex.userId === userId
            );
            if (examiner?.classes?.length > 0) {
              setSelectedClassId(examiner.classes[0].classId);
            }
          } else {
            setSelectedClassId(examClasses[0].classId);
          }
        }
      } catch {
        toast({
          title: t("results.loadError"),
          variant: "destructive",
        });
      } finally {
        setDetailLoading(false);
      }
    };

    fetchDetail();
  }, [selectedExamId, userId, role]);

  // ── When class changes, load students and results ──
  useEffect(() => {
    if (!selectedExamId || !selectedClassId) {
      setStudents([]);
      setResults([]);
      return;
    }

    const fetchStudentsAndResults = async () => {
      try {
        // Fetch students for this class
        try {
          const { data: studentsData } = await cachedFetch<{ students: StudentInfo[] }>(
            `/api/students?madrasaId=${madrasaId}&classId=${selectedClassId}&isActive=true`,
            { madrasaId }
          );
          setStudents(studentsData?.students || []);
        } catch {}

        // Fetch results for this exam and class
        try {
          const { data: resultsData } = await cachedFetch<{ results: ResultInfo[] }>(
            `/api/results?examId=${selectedExamId}&classId=${selectedClassId}`,
            { madrasaId }
          );
          setResults(resultsData?.results || []);

          // Pre-fill marks for mumtahin view
          const marksMap: Record<string, Record<string, number>> = {};
          const notesMap: Record<string, string> = {};
          const submitted = new Set<string>();

          (resultsData?.results || []).forEach((r: ResultInfo) => {
            submitted.add(r.studentId);
            notesMap[r.studentId] = r.examinerNote || "";
            const catMarks: Record<string, number> = {};
            r.marks.forEach((m) => {
              catMarks[m.categoryId] = m.obtained;
            });
            marksMap[r.studentId] = catMarks;
          });

          setStudentMarks(marksMap);
          setStudentNotes(notesMap);
          setSubmittedStudents(submitted);
        } catch {}
      } catch {
        toast({
          title: t("results.loadError"),
          variant: "destructive",
        });
      }
    };

    fetchStudentsAndResults();
  }, [selectedExamId, selectedClassId, madrasaId]);

  // ── Available classes for selected exam ──
  const availableClasses = (() => {
    if (!examDetail) return [];
    if (role === "MUMTAHIN") {
      const examiner = (examDetail.examiners || []).find(
        (ex: any) => ex.userId === userId
      );
      if (!examiner) return [];
      return (examDetail.classes || []).filter((ec: ExamClassInfo) =>
        examiner.classes.some((exc: any) => exc.classId === ec.classId)
      );
    }
    return examDetail.classes || [];
  })();

  // ── Categories ──
  const categories: CategoryInfo[] = examDetail?.categories || [];
  const totalMarks: number = examDetail?.totalMarks || 0;

  // ── Update student mark ──
  const updateStudentMark = (
    studentId: string,
    categoryId: string,
    value: number
  ) => {
    const cat = categories.find((c) => c.id === categoryId);
    const maxMarks = cat?.totalMarks || 0;
    const clamped = Math.max(0, Math.min(value, maxMarks));

    setStudentMarks((prev) => ({
      ...prev,
      [studentId]: {
        ...(prev[studentId] || {}),
        [categoryId]: clamped,
      },
    }));
  };

  // ── Submit marks for one student ──
  const handleSubmitMarks = async (studentId: string) => {
    const marks = studentMarks[studentId] || {};
    const marksArray = categories
      .map((cat) => ({
        categoryId: cat.id,
        obtained: marks[cat.id] || 0,
      }))
      .filter((m) => m.obtained !== undefined);

    try {
      const res = await queuedFetch("/api/results", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          examId: selectedExamId,
          studentId,
          marks: marksArray,
          examinerNote: studentNotes[studentId] || null,
        }),
      }, { invalidatePatterns: ["/api/results", "/api/exams"], madrasaId });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed");
      }
      setSubmittedStudents((prev) => new Set([...prev, studentId]));
      toast({ title: t("results.resultsSaved") });
    } catch (err: any) {
      toast({
        title: err.message || t("results.resultsSaveError"),
        variant: "destructive",
      });
    }
  };

  // ── Submit all marks ──
  const handleSubmitAll = async () => {
    setSubmitting(true);
    let success = 0;
    let fail = 0;

    for (const student of students) {
      const marks = studentMarks[student.id] || {};
      const hasAnyMarks = categories.some(
        (cat) => (marks[cat.id] || 0) > 0
      );
      if (!hasAnyMarks) continue;

      const marksArray = categories.map((cat) => ({
        categoryId: cat.id,
        obtained: marks[cat.id] || 0,
      }));

      try {
        const res = await queuedFetch("/api/results", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            examId: selectedExamId,
            studentId: student.id,
            marks: marksArray,
            examinerNote: studentNotes[student.id] || null,
          }),
        }, { invalidatePatterns: ["/api/results", "/api/exams"], madrasaId });
        if (res.ok) {
          success++;
          setSubmittedStudents((prev) => new Set([...prev, student.id]));
        } else {
          fail++;
        }
      } catch {
        fail++;
      }
    }

    setSubmitting(false);
    if (fail === 0) {
      toast({ title: t("results.resultsSaved") });
    } else {
      toast({
        title: `${success} ${t("results.resultsSaved")}, ${fail}`,
        variant: "destructive",
      });
    }
  };

  // ── Nazim view: get all results sorted ──
  const sortedResults = [...results].sort(
    (a, b) => b.totalObtained - a.totalObtained
  );

  // ── Group results by class ──
  const resultsByClass: Record<string, ResultInfo[]> = {};
  sortedResults.forEach((r) => {
    const clsId = r.student.currentClassId;
    if (!resultsByClass[clsId]) resultsByClass[clsId] = [];
    resultsByClass[clsId].push(r);
  });

  // ── Grade helper ──
  const getGrade = (pct: number): string => {
    if (pct >= 90) return "A+";
    if (pct >= 80) return "A";
    if (pct >= 70) return "B";
    if (pct >= 60) return "C";
    if (pct >= 50) return "D";
    return "F";
  };

  // ── Build print HTML ──
  const buildResultsPrintHTML = () => {
    if (!examDetail || sortedResults.length === 0) return null;

    const madrasaName = user?.madrasaName || "";
    const examTitle = examDetail.title || "";
    const examDate = examDetail.date
      ? new Date(examDetail.date).toLocaleDateString(isUrdu ? "ur-PK" : "en-US", {
          year: "numeric",
          month: "long",
          day: "numeric",
        })
      : "";
    const className =
      availableClasses.find((ec: ExamClassInfo) => ec.classId === selectedClassId)?.class?.name || "";
    const examinerName = (examDetail.examiners || [])
      .map((ex: any) => ex.user?.name || ex.name || "")
      .filter(Boolean)
      .join(isUrdu ? "، " : ", ");

    // Build table rows
    const tableHeaderCols = [
      `<th style="padding:6px 4px;text-align:center;font-weight:700;font-size:11px;width:28px;white-space:nowrap;">${t("results.serialNumber")}</th>`,
      `<th style="padding:6px 6px;text-align:center;font-weight:700;font-size:11px;min-width:90px;">${t("results.studentName")}</th>`,
      `<th style="padding:6px 6px;text-align:center;font-weight:700;font-size:11px;min-width:75px;">${t("results.fatherName")}</th>`,
    ];
    // Category columns
    categories.forEach((cat) => {
      tableHeaderCols.push(
        `<th style="padding:6px 4px;text-align:center;font-weight:700;font-size:11px;width:42px;white-space:nowrap;">${cat.name}<br/><span style="font-size:9px;font-weight:400;opacity:0.8;">(${cat.totalMarks})</span></th>`
      );
    });
    tableHeaderCols.push(
      `<th style="padding:6px 4px;text-align:center;font-weight:700;font-size:10px;width:34px;white-space:nowrap;">${t("results.totalObtained")}</th>`,
      `<th style="padding:6px 4px;text-align:center;font-weight:700;font-size:10px;width:30px;white-space:nowrap;">${t("results.totalMarks")}</th>`,
      `<th style="padding:6px 4px;text-align:center;font-weight:700;font-size:10px;width:34px;white-space:nowrap;">${t("results.percentage")}</th>`,
      `<th style="padding:6px 4px;text-align:center;font-weight:700;font-size:11px;width:40px;white-space:nowrap;">${t("results.grade")}</th>`
    );

    // Filter results for selected class
    const filteredResults =
      selectedClassId === "__all"
        ? sortedResults
        : sortedResults.filter((r) => r.student.currentClassId === selectedClassId);

    const tableRows = filteredResults
      .map((r, idx) => {
        const catMarksMap = new Map<string, number>();
        r.marks.forEach((m) => {
          catMarksMap.set(m.categoryId, m.obtained);
        });
        const pct = totalMarks > 0 ? Math.round((r.totalObtained / totalMarks) * 100) : 0;
        const grade = getGrade(pct);
        const pctColor = pct >= 80 ? "#15803d" : pct >= 60 ? "#a16207" : "#b91c1c";
        const gradeBg =
          pct >= 80
            ? "background:#dcfce7;color:#15803d;"
            : pct >= 60
              ? "background:#fef9c3;color:#a16207;"
              : "background:#fee2e2;color:#b91c1c;";
        const rowBg = idx % 2 === 1 ? "background:#f8faf9;" : "";

        const cols = [
          `<td style="padding:4px;text-align:center;font-size:11px;white-space:nowrap;${rowBg}">${idx + 1}</td>`,
          `<td style="padding:4px 6px;text-align:start;font-size:12px;font-weight:600;white-space:nowrap;${rowBg}">${r.student.name}</td>`,
          `<td style="padding:4px 6px;text-align:start;font-size:12px;color:#555;white-space:nowrap;${rowBg}">${r.student.fatherName}</td>`,
        ];
        categories.forEach((cat) => {
          const mark = catMarksMap.get(cat.id) || 0;
          cols.push(
            `<td style="padding:4px;text-align:center;font-size:11px;white-space:nowrap;${rowBg}">${mark}</td>`
          );
        });
        cols.push(
          `<td style="padding:4px;text-align:center;font-size:11px;font-weight:700;white-space:nowrap;${rowBg}">${r.totalObtained}</td>`,
          `<td style="padding:4px;text-align:center;font-size:11px;white-space:nowrap;${rowBg}">${totalMarks}</td>`,
          `<td style="padding:4px;text-align:center;font-size:11px;font-weight:700;color:${pctColor};white-space:nowrap;${rowBg}">${pct}%</td>`,
          `<td style="padding:4px;text-align:center;white-space:nowrap;${rowBg}"><span style="display:inline-block;padding:2px 6px;border-radius:6px;font-weight:700;font-size:10px;${gradeBg}">${grade}</span></td>`
        );

        return `<tr>${cols.join("")}</tr>`;
      })
      .join("");

    // Info table 2x4 grid
    const infoLabels = [t("results.className"), t("results.exam"), t("results.date"), t("results.examiner")];
    const infoValues = [className, examTitle, examDate, examinerName || "—"];

    const infoTitleCells = infoLabels
      .map(
        (label) =>
          `<td style="padding:6px 12px;text-align:center;font-weight:700;color:#0d2818;background:#f0f4f1;font-size:12px;border:1px solid #d4d4d4;">${label}</td>`
      )
      .join("");
    const infoValueCells = infoValues
      .map(
        (val) =>
          `<td style="padding:6px 12px;text-align:center;font-size:13px;font-weight:600;border:1px solid #d4d4d4;">${val}</td>`
      )
      .join("");

    return `<!DOCTYPE html>
<html dir="${dir}" lang="${isUrdu ? "ur" : "en"}">
<head>
  <meta charset="utf-8" />
  <title>${examTitle} - ${t("results.examResults")}</title>
  <style>
    @page {
      size: A4 portrait;
      margin: 10mm;
    }
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      font-family: 'Noto Naskh Arabic', 'Noto Nastaliq Urdu', 'Jameel Noori Nastaleeq', serif;
      background: white;
      color: #1a1a1a;
      direction: ${dir};
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    :root {
      --urdu-font-family: 'Noto Naskh Arabic', 'Noto Nastaliq Urdu', 'Jameel Noori Nastaleeq', serif;
    }
    .report-card {
      background: #fff;
      border: 2px solid #1a3a2a;
      border-radius: 4px;
      overflow: hidden;
      font-family: 'Noto Naskh Arabic', serif;
      color: #1a1a1a;
      width: 190mm;
      margin: 0 auto;
    }
    .report-ornamental-top, .report-ornamental-bottom {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 12px;
      padding: 6px 20px;
      background: linear-gradient(to left, #0d2818, #1a4a30, #0d2818);
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .ornament-line {
      flex: 1;
      height: 1px;
      background: linear-gradient(to left, transparent, #c4a962, transparent);
    }
    .ornament-diamond { color: #c4a962; font-size: 12px; }
    .report-header {
      text-align: center;
      padding: 20px 24px 12px;
      background: linear-gradient(to bottom, #f8faf9, #ffffff);
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .report-madrasa-name { font-size: 22px; font-weight: 900; color: #0d2818; margin: 0 0 2px; }
    .report-title-divider { display: flex; align-items: center; justify-content: center; gap: 10px; margin: 10px 0 6px; }
    .report-title-divider .divider-line { flex: 1; max-width: 100px; height: 1px; background: linear-gradient(to left, transparent, #1a4a30, transparent); }
    .report-title-divider .divider-icon { color: #1a4a30; font-size: 10px; }
    .report-title { font-size: 18px; font-weight: 800; color: #1a4a30; margin: 0 0 2px; }
    .info-table { margin: 12px 20px; width: calc(100% - 40px); border-collapse: collapse; }
    .data-table { margin: 0 20px; width: calc(100% - 40px); border-collapse: collapse; table-layout: auto; }
    .data-table thead th { background: #1a4a30; color: #fff; font-weight: 700; font-size: 11px; padding: 6px 4px; border: 1px solid #2d6a4f; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .data-table tbody td { font-size: 11px; padding: 4px; border: 1px solid #d4d4d4; }
    .report-footer { padding: 20px 24px 12px; margin-top: 16px; border-top: 1px solid #d4d4d4; }
    .signature-area { display: flex; align-items: flex-end; justify-content: space-between; gap: 20px; }
    .signature-block { text-align: center; flex: 1; }
    .signature-dotted-line { border-bottom: 1.5px dotted #888; min-width: 140px; margin-bottom: 4px; }
    .signature-label { font-size: 10px; color: #555; font-weight: 600; }
    .stamp-area { display: flex; align-items: flex-end; justify-content: center; flex: 0.8; }
    .stamp-box { width: 80px; height: 80px; border: 2px dashed #c4a962; border-radius: 50%; display: flex; align-items: center; justify-content: center; margin-bottom: 4px; }
    .stamp-text { font-size: 11px; color: #c4a962; font-weight: 700; }
    .report-footer-note { text-align: center; margin-top: 12px; font-size: 11px; color: #1a4a30; font-weight: 600; }
    [dir="rtl"] table { text-align: right; }
    [dir="rtl"] th { text-align: center; }
    [dir="rtl"] td { text-align: center; }
    [dir="rtl"] td[dir="ltr"], [dir="rtl"] th[dir="ltr"] { text-align: left; }
  </style>
</head>
<body>
  <div class="report-card">
    <div class="report-ornamental-top">
      <span class="ornament-line"></span>
      <span class="ornament-diamond">◆</span>
      <span class="ornament-line"></span>
      <span class="ornament-diamond">◆</span>
      <span class="ornament-line"></span>
    </div>

    <div class="report-header">
      <p class="report-madrasa-name">${madrasaName}</p>
      <div class="report-title-divider">
        <span class="divider-line"></span>
        <span class="divider-icon">◆</span>
        <span class="divider-line"></span>
      </div>
      <p class="report-title">${t("results.examResults")}</p>
    </div>

    <table class="info-table">
      <tr>${infoTitleCells}</tr>
      <tr>${infoValueCells}</tr>
    </table>

    <table class="data-table">
      <thead>
        <tr>${tableHeaderCols.join("")}</tr>
      </thead>
      <tbody>
        ${tableRows}
      </tbody>
    </table>

    <div class="report-footer">
      <div class="signature-area">
        <div class="signature-block">
          <div class="signature-dotted-line">&nbsp;</div>
          <p class="signature-label">${t("results.teacherSignature")}</p>
        </div>
        <div class="stamp-area">
          <div class="stamp-box">
            <span class="stamp-text">${t("results.stamp")}</span>
          </div>
        </div>
        <div class="signature-block">
          <div class="signature-dotted-line">&nbsp;</div>
          <p class="signature-label">${t("results.nazimSignature")}</p>
        </div>
      </div>
      <p class="report-footer-note">${t("results.footerPrayer")}</p>
    </div>

    <div class="report-ornamental-bottom">
      <span class="ornament-line"></span>
      <span class="ornament-diamond">◆</span>
      <span class="ornament-line"></span>
      <span class="ornament-diamond">◆</span>
      <span class="ornament-line"></span>
    </div>
  </div>
</body>
</html>`;
  };

  // ── Print ──
  const handlePrint = () => {
    const htmlContent = buildResultsPrintHTML();
    if (!htmlContent) {
      toast({ title: t("results.loadError"), variant: "destructive" });
      return;
    }

    // Create a hidden iframe for printing
    const iframe = document.createElement("iframe");
    iframe.style.position = "fixed";
    iframe.style.right = "0";
    iframe.style.bottom = "0";
    iframe.style.width = "0";
    iframe.style.height = "0";
    iframe.style.border = "0";
    document.body.appendChild(iframe);

    const iframeDoc = iframe.contentDocument || iframe.contentWindow?.document;
    if (!iframeDoc) {
      document.body.removeChild(iframe);
      toast({ title: t("results.loadError"), variant: "destructive" });
      return;
    }

    iframeDoc.open();
    iframeDoc.write(htmlContent);
    iframeDoc.close();

    // Wait for content to render, then print
    iframe.onload = () => {
      setTimeout(() => {
        try {
          iframe.contentWindow?.focus();
          iframe.contentWindow?.print();
        } catch (e) {
          console.error("Print error:", e);
        }
        // Remove iframe after a short delay
        setTimeout(() => {
          try {
            document.body.removeChild(iframe);
          } catch {}
        }, 1000);
      }, 500);
    };

    // Fallback in case onload doesn't fire
    setTimeout(() => {
      try {
        if (iframe.contentWindow) {
          iframe.contentWindow.focus();
          iframe.contentWindow.print();
        }
      } catch {}
      setTimeout(() => {
        try {
          document.body.removeChild(iframe);
        } catch {}
      }, 1000);
    }, 2000);
  };

  // ── Loading ──
  if (loading) {
    return (
      <div className="space-y-8" dir={dir}>
        <Skeleton className="h-8 w-32 rounded-xl" />
        <div className="space-y-4">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      </div>
    );
  }

  // ═══════════════════════════════════════════════════════════
  // MUMTAHIN VIEW
  // ═══════════════════════════════════════════════════════════
  if (role === "MUMTAHIN") {
    return (
      <div className="space-y-8" dir={dir}>
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-primary/20 to-primary/5 shadow-sm">
            <Trophy className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-primary" style={isUrdu ? urdu : undefined}>
              {t("results.title")}
            </h1>
            <p className="text-xs text-muted-foreground mt-0.5" style={isUrdu ? urdu : undefined}>
              {t("results.subtitle")}
            </p>
          </div>
        </div>
        <div className="h-1 rounded-full bg-gradient-to-l from-primary/40 via-primary/20 to-transparent" />

        {/* ── Exam Selector ── */}
        <div className="space-y-2">
          <Label style={isUrdu ? urdu : undefined}>{t("results.selectExam")}</Label>
          <Select
            value={selectedExamId}
            onValueChange={(val) => {
              setSelectedExamId(val);
              setSelectedClassId("");
              setSubmittedStudents(new Set());
            }}
          >
            <SelectTrigger className="w-full" style={isUrdu ? urdu : undefined}>
              <SelectValue placeholder={t("results.selectExam")} />
            </SelectTrigger>
            <SelectContent>
              {exams.length === 0 ? (
                <SelectItem value="__none" disabled>
                  {t("results.noExams")}
                </SelectItem>
              ) : (
                exams.map((e) => (
                  <SelectItem key={e.id} value={e.id}>
                    {e.title} — {new Date(e.date).toLocaleDateString("ur-PK")}
                  </SelectItem>
                ))
              )}
            </SelectContent>
          </Select>
        </div>

        {/* ── Class Selector ── */}
        {selectedExamId && availableClasses.length > 1 && (
          <div className="space-y-2">
            <Label style={isUrdu ? urdu : undefined}>{t("results.selectClass")}</Label>
            <Select
              value={selectedClassId}
              onValueChange={(val) => {
                setSelectedClassId(val);
                setSubmittedStudents(new Set());
              }}
            >
              <SelectTrigger className="w-full" style={isUrdu ? urdu : undefined}>
                <SelectValue placeholder={t("results.selectClass")} />
              </SelectTrigger>
              <SelectContent>
                {availableClasses.map((ec: ExamClassInfo) => (
                  <SelectItem key={ec.classId} value={ec.classId}>
                    {ec.class.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        {detailLoading && (
          <div className="space-y-4">
            <Skeleton className="h-40 w-full" />
            <Skeleton className="h-60 w-full" />
          </div>
        )}

        {/* ── Exam Info ── */}
        {examDetail && !detailLoading && (
          <Card className="rounded-2xl border-0 shadow-sm">
            <CardContent className="p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-base" style={isUrdu ? urdu : undefined}>
                  {examDetail.title}
                </h3>
                <Badge variant="outline" className="rounded-lg" style={isUrdu ? urdu : undefined}>
                  {totalMarks} {t("results.totalMarks")}
                </Badge>
              </div>
              <div className="flex flex-wrap gap-2">
                {categories.map((cat) => (
                  <Badge key={cat.id} variant="secondary" className="rounded-lg text-xs" style={isUrdu ? urdu : undefined}>
                    {cat.name}: {cat.totalMarks}
                  </Badge>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* ── Student Marks Entry ── */}
        {selectedClassId && !detailLoading && (
          <div className="space-y-4">
            {/* ── Class Note ── */}
            <Card className="rounded-2xl border-0 shadow-sm">
              <CardContent className="p-5 space-y-3">
                <Label style={isUrdu ? urdu : undefined} className="flex items-center gap-2">
                  <MessageSquare className="h-4 w-4 text-muted-foreground" />
                  {t("results.classComment")}
                </Label>
                <Textarea
                  value={classNote}
                  onChange={(e) => setClassNote(e.target.value)}
                  style={isUrdu ? urdu : undefined}
                  placeholder={t("results.classComment")}
                  rows={2}
                  className="rounded-xl"
                />
              </CardContent>
            </Card>

            {/* ── Students ── */}
            {students.length === 0 ? (
              <Card className="rounded-2xl border-0 shadow-sm">
                <CardContent className="py-8 text-center text-muted-foreground" style={isUrdu ? urdu : undefined}>
                  {t("results.noStudents")}
                </CardContent>
              </Card>
            ) : (
              students.map((student) => {
                const isSubmitted = submittedStudents.has(student.id);
                const studentTotalObtained = categories.reduce(
                  (sum, cat) =>
                    sum + ((studentMarks[student.id] || {})[cat.id] || 0),
                  0
                );

                return (
                  <Card
                    key={student.id}
                    className={`rounded-2xl border-0 shadow-sm hover:shadow-md transition-shadow overflow-hidden ${
                      isSubmitted
                        ? "ring-1 ring-emerald-200 dark:ring-emerald-800"
                        : ""
                    }`}
                  >
                    <CardContent className="p-5 space-y-4">
                      {/* ── Student Header ── */}
                      <div className="flex items-center justify-between">
                        <div>
                          <h4 className="font-bold text-sm" style={isUrdu ? urdu : undefined}>
                            {student.name}
                          </h4>
                          <p
                            className="text-xs text-muted-foreground"
                            style={isUrdu ? urdu : undefined}
                          >
                            {t("results.studentName")}: {student.fatherName}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          {isSubmitted && (
                            <Badge
                              className="rounded-lg bg-emerald-100 text-emerald-700 border-emerald-300 dark:bg-emerald-900/30 dark:text-emerald-400 dark:border-emerald-700"
                              style={isUrdu ? urdu : undefined}
                            >
                              <CheckCircle className="h-3 w-3 ml-1" />
                              {t("results.saveResults")}
                            </Badge>
                          )}
                          <span
                            className="text-sm font-bold text-muted-foreground"
                            dir="ltr"
                          >
                            {studentTotalObtained}/{totalMarks}
                          </span>
                        </div>
                      </div>

                      <Separator />

                      {/* ── Category Marks ── */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {categories.map((cat) => (
                          <div key={cat.id} className="space-y-1">
                            <div className="flex items-center justify-between">
                              <Label
                                className="text-xs"
                                style={isUrdu ? urdu : undefined}
                              >
                                {cat.name}
                              </Label>
                              <span className="text-xs text-muted-foreground" dir="ltr">
                                /{cat.totalMarks}
                              </span>
                            </div>
                            <Input
                              type="number"
                              min={0}
                              max={cat.totalMarks}
                              value={
                                (studentMarks[student.id] || {})[cat.id] ??
                                ""
                              }
                              onChange={(e) =>
                                updateStudentMark(
                                  student.id,
                                  cat.id,
                                  Number(e.target.value) || 0
                                )
                              }
                              disabled={isSubmitted}
                              dir="ltr"
                              className="text-right h-9"
                              placeholder="0"
                            />
                          </div>
                        ))}
                      </div>

                      {/* ── Examiner Note ── */}
                      <div className="space-y-1">
                        <Label className="text-xs" style={isUrdu ? urdu : undefined}>
                          {t("results.individualComment")}
                        </Label>
                        <Textarea
                          value={studentNotes[student.id] || ""}
                          onChange={(e) =>
                            setStudentNotes((prev) => ({
                              ...prev,
                              [student.id]: e.target.value,
                            }))
                          }
                          disabled={isSubmitted}
                          style={isUrdu ? urdu : undefined}
                          placeholder={t("results.individualComment")}
                          rows={2}
                        />
                      </div>

                      {/* ── Submit Button ── */}
                      {!isSubmitted && (
                        <Button
                          size="sm"
                          onClick={() => handleSubmitMarks(student.id)}
                          className="w-full bg-gradient-to-l from-emerald-600 to-emerald-500 hover:from-emerald-700 hover:to-emerald-600 text-white rounded-2xl shadow-md shadow-emerald-200 dark:shadow-emerald-900/30 gap-1.5"
                          style={isUrdu ? urdu : undefined}
                        >
                          <FileCheck className="h-3.5 w-3.5" />
                          {t("results.submitResult")}
                        </Button>
                      )}
                    </CardContent>
                  </Card>
                );
              })
            )}

            {/* ── Submit All Button ── */}
            {students.length > 0 && (
              <Button
                size="lg"
                onClick={handleSubmitAll}
                disabled={submitting}
                className="w-full bg-gradient-to-l from-emerald-600 to-emerald-500 hover:from-emerald-700 hover:to-emerald-600 text-white rounded-2xl shadow-md shadow-emerald-200 dark:shadow-emerald-900/30 gap-2"
                style={isUrdu ? urdu : undefined}
              >
                {submitting ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : (
                  <ClipboardList className="h-5 w-5" />
                )}
                {t("results.submitAllResults")}
              </Button>
            )}
          </div>
        )}
      </div>
    );
  }

  // ═══════════════════════════════════════════════════════════
  // NAZIM / ADMIN / OTHER VIEW
  // ═══════════════════════════════════════════════════════════
  return (
    <div className="space-y-8" dir={dir}>
      <div className="text-center">
        <div className="flex items-center justify-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-primary/20 to-primary/5 shadow-sm">
            <Trophy className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-primary" style={isUrdu ? urdu : undefined}>
              {t("results.title")}
            </h1>
            <p className="text-xs text-muted-foreground mt-0.5" style={isUrdu ? urdu : undefined}>
              {t("results.subtitle")}
            </p>
          </div>
        </div>
        <div className="h-1 rounded-full bg-gradient-to-l from-primary/40 via-primary/20 to-transparent mt-3 max-w-xs mx-auto" />
        {selectedExamId && selectedClassId && results.length > 0 && (
          <div className="mt-3">
            <Button
              variant="outline"
              className="gap-2 rounded-xl border-blue-300 dark:border-blue-700 text-blue-700 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900/20 min-w-[120px]"
              onClick={handlePrint}
              style={isUrdu ? urdu : undefined}
            >
              <Printer className="h-4 w-4" />
              {t("results.printResults")}
            </Button>
          </div>
        )}
      </div>

      {/* ── Exam & Class Selectors ── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
        <div className="space-y-2">
          <Label style={isUrdu ? urdu : undefined}>{t("results.selectExam")}</Label>
          <Select
            value={selectedExamId}
            onValueChange={(val) => {
              setSelectedExamId(val);
              setSelectedClassId("");
            }}
          >
            <SelectTrigger className="w-full" style={isUrdu ? urdu : undefined}>
              <SelectValue placeholder={t("results.selectExam")} />
            </SelectTrigger>
            <SelectContent>
              {exams.length === 0 ? (
                <SelectItem value="__none" disabled>
                  {t("results.noExams")}
                </SelectItem>
              ) : (
                exams.map((e) => (
                  <SelectItem key={e.id} value={e.id}>
                    {e.title} — {new Date(e.date).toLocaleDateString("ur-PK")}
                  </SelectItem>
                ))
              )}
            </SelectContent>
          </Select>
        </div>

        {selectedExamId && availableClasses.length > 0 && (
          <div className="space-y-2">
            <Label style={isUrdu ? urdu : undefined}>{t("results.selectClass")}</Label>
            <Select
              value={selectedClassId}
              onValueChange={setSelectedClassId}
            >
              <SelectTrigger className="w-full" style={isUrdu ? urdu : undefined}>
                <SelectValue placeholder={t("results.selectClass")} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__all">{t("results.selectClass")}</SelectItem>
                {availableClasses.map((ec: ExamClassInfo) => (
                  <SelectItem key={ec.classId} value={ec.classId}>
                    {ec.class.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
      </div>

      {detailLoading && (
        <div className="space-y-4">
          <Skeleton className="h-64 w-full" />
        </div>
      )}

      {/* ── No exam selected ── */}
      {!selectedExamId && !loading && (
        <Card className="rounded-2xl border-0 shadow-sm">
          <CardContent className="py-12 text-center" style={isUrdu ? urdu : undefined}>
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-muted/50 mx-auto mb-4">
              <FileCheck className="h-7 w-7 text-muted-foreground/70" />
            </div>
            <p className="text-lg font-medium text-muted-foreground">
              {t("results.selectExam")}
            </p>
            <p className="text-sm text-muted-foreground mt-1">
              {t("results.subtitle")}
            </p>
          </CardContent>
        </Card>
      )}

      {/* ── Quick Stats Row ── */}
      {selectedExamId && selectedClassId && !detailLoading && results.length > 0 && (() => {
        const totalExams = results.length;
        const avgScore = totalMarks > 0 && totalExams > 0
          ? Math.round(results.reduce((sum, r) => sum + r.totalObtained, 0) / totalExams / totalMarks * 100)
          : 0;
        const passCount = results.filter((r) => {
          const pct = totalMarks > 0 ? (r.totalObtained / totalMarks) * 100 : 0;
          return pct >= 50; // A+/A/B/C = pass (>=50%)
        }).length;
        const passRate = totalExams > 0 ? Math.round((passCount / totalExams) * 100) : 0;
        const topPos = 1; // Best position is always 1st

        const stats = [
          { label: t("results.totalExams"), value: totalExams, icon: FileCheck, gradient: "from-emerald-100 to-emerald-50 dark:from-emerald-900/30 dark:to-emerald-800/20", iconColor: "text-emerald-600 dark:text-emerald-400" },
          { label: t("results.avgScore"), value: `${avgScore}%`, icon: TrendingUp, gradient: "from-teal-100 to-teal-50 dark:from-teal-900/30 dark:to-teal-800/20", iconColor: "text-teal-600 dark:text-teal-400" },
          { label: t("results.passRate"), value: `${passRate}%`, icon: CheckCircle, gradient: "from-amber-100 to-amber-50 dark:from-amber-900/30 dark:to-amber-800/20", iconColor: "text-amber-600 dark:text-amber-400" },
          { label: t("results.topPosition"), value: `#${topPos}`, icon: Trophy, gradient: "from-purple-100 to-purple-50 dark:from-purple-900/30 dark:to-purple-800/20", iconColor: "text-purple-600 dark:text-purple-400" },
        ];

        return (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {stats.map((stat) => (
              <Card key={stat.label} className="rounded-2xl border-0 shadow-sm hover:shadow-md transition-all duration-200">
                <CardContent className="p-4 flex items-center gap-3">
                  <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${stat.gradient} shadow-sm`}>
                    <stat.icon className={`h-5 w-5 ${stat.iconColor}`} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs text-muted-foreground truncate" style={isUrdu ? urdu : undefined}>{stat.label}</p>
                    <p className="text-lg font-bold" dir="ltr">{stat.value}</p>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        );
      })()}

      {/* ── Grade Distribution ── */}
      {selectedExamId && selectedClassId && !detailLoading && results.length > 0 && (() => {
        const gradeCounts: Record<string, number> = { "A+": 0, "A": 0, "B": 0, "C": 0, "D": 0, "F": 0 };
        results.forEach((r) => {
          const pct = totalMarks > 0 ? (r.totalObtained / totalMarks) * 100 : 0;
          if (pct >= 90) gradeCounts["A+"]++;
          else if (pct >= 80) gradeCounts["A"]++;
          else if (pct >= 70) gradeCounts["B"]++;
          else if (pct >= 60) gradeCounts["C"]++;
          else if (pct >= 50) gradeCounts["D"]++;
          else gradeCounts["F"]++;
        });
        const total = results.length;
        const gradeColors: Record<string, string> = {
          "A+": "bg-emerald-500", "A": "bg-emerald-400", "B": "bg-teal-500",
          "C": "bg-amber-500", "D": "bg-orange-500", "F": "bg-red-500",
        };
        const gradeTextColors: Record<string, string> = {
          "A+": "text-emerald-600 dark:text-emerald-400", "A": "text-emerald-500 dark:text-emerald-400",
          "B": "text-teal-600 dark:text-teal-400", "C": "text-amber-600 dark:text-amber-400",
          "D": "text-orange-600 dark:text-orange-400", "F": "text-red-600 dark:text-red-400",
        };

        return (
          <Card className="rounded-2xl border-0 shadow-sm">
            <CardHeader className="pb-2">
              <CardTitle style={isUrdu ? urdu : undefined} className="flex items-center gap-2 text-sm">
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-primary/20 to-primary/5">
                  <ClipboardList className="h-3.5 w-3.5 text-primary" />
                </div>
                {t("results.gradeDistribution")}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {/* Stacked bar */}
              <div className="flex h-4 rounded-full overflow-hidden bg-muted/30">
                {Object.entries(gradeCounts).map(([grade, count]) => {
                  if (count === 0) return null;
                  const widthPct = (count / total) * 100;
                  return (
                    <div
                      key={grade}
                      className={`${gradeColors[grade]} transition-all duration-500`}
                      style={{ width: `${Math.max(widthPct, 2)}%` }}
                      title={`${grade}: ${count} (${Math.round(widthPct)}%)`}
                    />
                  );
                })}
              </div>
              {/* Legend */}
              <div className="flex flex-wrap gap-x-4 gap-y-1.5">
                {Object.entries(gradeCounts).map(([grade, count]) => {
                  const pct = total > 0 ? Math.round((count / total) * 100) : 0;
                  return (
                    <div key={grade} className="flex items-center gap-1.5 text-xs">
                      <div className={`w-2.5 h-2.5 rounded-sm ${gradeColors[grade]}`} />
                      <span className={`font-bold ${gradeTextColors[grade]}`}>{grade}</span>
                      <span className="text-muted-foreground" dir="ltr">{count} ({pct}%)</span>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        );
      })()}

      {/* ── Results Table ── */}
      {selectedExamId && selectedClassId && !detailLoading && results.length > 0 && (
        <>
          {/* ── Class-wise results if "all" selected ── */}
          {selectedClassId === "__all" ? (
            Object.entries(resultsByClass).map(([clsId, clsResults]) => {
              const className =
                availableClasses.find(
                  (ec: ExamClassInfo) => ec.classId === clsId
                )?.class?.name || clsId;

              return (
                <Card key={clsId} className="rounded-2xl border-0 shadow-sm">
                  <CardHeader className="pb-3">
                    <CardTitle style={isUrdu ? urdu : undefined} className="flex items-center gap-2">
                      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10">
                        <ClipboardList className="h-4 w-4 text-primary" />
                      </div>
                      {className}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="p-0">
                    <ScrollArea className="max-h-96">
                      <ResultsTable
                        results={clsResults}
                        totalMarks={totalMarks}
                        categories={categories}
                      />
                    </ScrollArea>
                  </CardContent>
                </Card>
              );
            })
          ) : (
            <Card className="rounded-2xl border-0 shadow-sm">
              <CardContent className="p-0">
                <ScrollArea className="max-h-[500px]">
                  <ResultsTable
                    results={sortedResults}
                    totalMarks={totalMarks}
                    categories={categories}
                  />
                </ScrollArea>
              </CardContent>
            </Card>
          )}

          {/* ── Position List ── */}
          <Card className="rounded-2xl border-0 shadow-sm">
            <CardHeader className="pb-3">
              <CardTitle style={isUrdu ? urdu : undefined} className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-100 dark:bg-amber-900/30">
                  <Trophy className="h-4 w-4 text-amber-500 dark:text-amber-400" />
                </div>
                {t("results.title")}
              </CardTitle>
            </CardHeader>
            <CardContent>
              {(() => {
                // Only show students from selected class if specific class selected
                const filteredResults =
                  selectedClassId === "__all"
                    ? sortedResults
                    : sortedResults.filter(
                        (r) => r.student.currentClassId === selectedClassId
                      );

                if (filteredResults.length === 0) {
                  return (
                    <p
                      className="py-6 text-center text-muted-foreground"
                      style={isUrdu ? urdu : undefined}
                    >
                      {t("results.noExams")}
                    </p>
                  );
                }

                return (
                  <div className="space-y-2">
                    {filteredResults.map((r, idx) => {
                      const position = idx + 1;
                      const pct =
                        totalMarks > 0
                          ? Math.round(
                              (r.totalObtained / totalMarks) * 100
                            )
                          : 0;
                      const pctBgColor =
                        pct >= 80
                          ? "bg-emerald-50 border-emerald-200 dark:bg-emerald-900/20 dark:border-emerald-700"
                          : pct >= 60
                            ? "bg-amber-50 border-amber-200 dark:bg-amber-900/20 dark:border-amber-700"
                            : "bg-red-50 border-red-200 dark:bg-red-900/20 dark:border-red-700";

                      return (
                        <div
                          key={r.id}
                          className={`flex items-center gap-4 p-3 rounded-xl border ${pctBgColor}`}
                        >
                          <PositionBadge position={position} />
                          <div className="flex-1 min-w-0">
                            <p
                              className="font-bold text-sm truncate"
                              style={isUrdu ? urdu : undefined}
                            >
                              {r.student.name}
                            </p>
                            <p
                              className="text-xs text-muted-foreground"
                              style={isUrdu ? urdu : undefined}
                            >
                              {r.student.fatherName}
                            </p>
                          </div>
                          <div className="text-left" dir="ltr">
                            <span className="font-bold">
                              {r.totalObtained}
                            </span>
                            <span className="text-muted-foreground">
                              /{totalMarks}
                            </span>
                          </div>
                          <PercentageDisplay
                            obtained={r.totalObtained}
                            total={totalMarks}
                          />
                        </div>
                      );
                    })}
                  </div>
                );
              })()}
            </CardContent>
          </Card>

          {/* ── Examiner Comments ── */}
          {sortedResults.some((r) => r.examinerNote) && (
            <Card className="rounded-2xl border-0 shadow-sm">
              <CardHeader className="pb-3">
                <CardTitle style={isUrdu ? urdu : undefined} className="flex items-center gap-2">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10">
                    <MessageSquare className="h-4 w-4 text-primary" />
                  </div>
                  {t("results.title")}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {sortedResults
                  .filter((r) => r.examinerNote)
                  .map((r) => (
                    <div
                      key={r.id}
                      className="rounded-xl border bg-muted/30 p-4"
                    >
                      <p className="font-medium text-sm" style={isUrdu ? urdu : undefined}>
                        {r.student.name}
                      </p>
                      <p
                        className="text-sm text-muted-foreground mt-1"
                        style={isUrdu ? urdu : undefined}
                      >
                        {r.examinerNote}
                      </p>
                    </div>
                  ))}
              </CardContent>
            </Card>
          )}
        </>
      )}

      {/* ── No results ── */}
      {selectedExamId &&
        selectedClassId &&
        !detailLoading &&
        results.length === 0 && (
          <Card className="rounded-2xl border-0 shadow-sm">
            <CardContent className="py-12 text-center" style={isUrdu ? urdu : undefined}>
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-muted/50 mx-auto mb-4">
                <FileCheck className="h-7 w-7 text-muted-foreground/70" />
              </div>
              <p className="text-lg font-medium text-muted-foreground">
                {t("results.noExams")}
              </p>
              <p className="text-sm text-muted-foreground mt-1">
                {t("results.noExams")}
              </p>
            </CardContent>
          </Card>
        )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// RESULTS TABLE SUB-COMPONENT
// ═══════════════════════════════════════════════════════════════
function ResultsTable({
  results,
  totalMarks,
  categories,
}: {
  results: ResultInfo[];
  totalMarks: number;
  categories: CategoryInfo[];
}) {
  const { t, dir, isUrdu } = useTranslation();
  // Sort by totalObtained descending to assign ranks
  const ranked = [...results].sort((a, b) => b.totalObtained - a.totalObtained);
  // Create a rank map
  const rankMap = new Map<string, number>();
  let currentRank = 1;
  for (let i = 0; i < ranked.length; i++) {
    if (i > 0 && ranked[i].totalObtained < ranked[i - 1].totalObtained) {
      currentRank = i + 1;
    }
    rankMap.set(ranked[i].id, currentRank);
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm border-collapse" dir={dir}>
        <thead>
          <tr className="bg-primary/10 border-b-2 border-primary/20">
            <th className="py-3 px-4 text-center font-bold text-foreground/90 border-l border-primary/10" style={isUrdu ? urdu : undefined}>{t("results.studentName")}</th>
            <th className="py-3 px-4 text-center font-bold text-foreground/90 border-l border-primary/10" style={isUrdu ? urdu : undefined}>{t("results.fatherName")}</th>
            <th className="py-3 px-4 text-center font-bold text-foreground/90 border-l border-primary/10" style={isUrdu ? urdu : undefined}>{t("results.totalMarks")}</th>
            {categories.map((cat, idx) => (
              <th key={cat.id} className={`py-3 px-4 text-center font-bold text-foreground/90 ${idx < categories.length - 1 ? "border-l border-primary/10" : ""}`} style={isUrdu ? urdu : undefined}>
                {cat.name}
              </th>
            ))}
            <th className="py-3 px-4 text-center font-bold text-foreground/90 border-l border-primary/10 border-r border-primary/10" style={isUrdu ? urdu : undefined}>{t("results.marksObtained")}</th>
            <th className="py-3 px-4 text-center font-bold text-foreground/90 border-l border-primary/10" style={isUrdu ? urdu : undefined}>{t("results.percentage")}</th>
            <th className="py-3 px-4 text-center font-bold text-foreground/90" style={isUrdu ? urdu : undefined}>{t("results.grade")}</th>
          </tr>
        </thead>
        <tbody>
          {results.map((r, idx) => {
            const rank = rankMap.get(r.id) || 0;
            const pct = totalMarks > 0 ? Math.round((r.totalObtained / totalMarks) * 100) : 0;
            const pctColor = pct >= 80
              ? "text-emerald-600 dark:text-emerald-400"
              : pct >= 60
                ? "text-amber-600 dark:text-amber-400"
                : "text-red-600 dark:text-red-400";

            // Get category marks map
            const catMarksMap = new Map<string, number>();
            r.marks.forEach((m) => {
              catMarksMap.set(m.categoryId, m.obtained);
            });

            const rankLabel = `${rank}`;
            const rankBg = rank === 1
              ? "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400"
              : rank === 2
                ? "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300"
                : rank === 3
                  ? "bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400"
                  : "bg-muted/50 text-muted-foreground";

            return (
              <tr key={r.id} className={`${idx % 2 === 0 ? "bg-transparent" : "bg-muted/15"} hover:bg-emerald-50/50 dark:hover:bg-emerald-900/10 transition-colors border-b border-border/50`}>
                <td className="py-3 px-4 text-center font-medium border-l border-border/30" style={isUrdu ? urdu : undefined}>
                  {r.student.name}
                </td>
                <td className="py-3 px-4 text-center text-muted-foreground border-l border-border/30" style={isUrdu ? urdu : undefined}>
                  {r.student.fatherName}
                </td>
                <td className="py-3 px-4 text-center font-bold border-l border-border/30" dir="ltr">
                  {totalMarks}
                </td>
                {categories.map((cat, cIdx) => (
                  <td key={cat.id} className={`py-3 px-4 text-center border-l border-border/30 ${cIdx === categories.length - 1 ? "border-r border-border/30" : ""}`} dir="ltr">
                    {catMarksMap.get(cat.id) || 0}
                  </td>
                ))}
                <td className="py-3 px-4 text-center font-bold border-l border-border/30" dir="ltr">
                  {r.totalObtained}
                </td>
                <td className="py-3 px-4 text-center border-l border-border/30">
                  <span className={`font-bold ${pctColor}`} dir="ltr">
                    {pct}%
                  </span>
                </td>
                <td className="py-3 px-4 text-center">
                  <span className={`inline-flex items-center justify-center px-2.5 py-1 rounded-lg text-xs font-bold ${rankBg}`} style={isUrdu ? urdu : undefined}>
                    {rankLabel}
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
