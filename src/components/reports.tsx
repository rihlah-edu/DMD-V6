"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { useSession } from "next-auth/react";
import { useAppStore } from "@/lib/store";

import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  FileText,
  Printer,
  MessageCircle,
  Loader2,
  Search,
  Users,
  TrendingUp,
  BookOpen,
  GraduationCap,
  ClipboardCheck,
  ArrowRight,
  Calendar,
  CalendarDays,
  Check,
  X,
} from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { useTranslation } from "@/lib/i18n";
import { cachedFetch } from "@/lib/data-cache";

const urdu = { fontFamily: "var(--urdu-font-family)" } as const;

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

interface ClassInfo {
  id: string;
  name: string;
}

interface StudentInfo {
  id: string;
  name: string;
  fatherName: string;
  fatherWhatsapp?: string;
  currentClassId: string;
  currentClass?: { id: string; name: string };
  madrasa?: { id: string; name: string };
}

interface ReportData {
  student: {
    id: string;
    name: string;
    fatherName: string;
    rollNumber: string;
    currentClass: { id: string; name: string } | null;
    teacherNames: string[];
    madrasa: { id: string; name: string; address?: string; city?: string; phone?: string };
  };
  period: { type: string; from: string; to: string };
  attendance: {
    total: number;
    present: number;
    absent: number;
    leave: number;
    holiday: number;
    workingDays: number;
    percentage: number;
  };
  completeWorkDays: number;
  sabaq: {
    totalEntries: number;
    totalAyahs: number;
    completedSurahs: string[];
    totalErrors: number;
    avgErrors: number;
    qualityBreakdown: { AALA: number; BEHTAR: number; KAMZOR: number };
  };
  sabqi: {
    totalDelivered: number;
    totalNotDelivered: number;
    totalErrors: number;
    qualityBreakdown: { AALA: number; BEHTAR: number; KAMZOR: number };
  };
  manzil: {
    totalEntries: number;
    totalParas: number;
    fullParas: number;
    halfParas: number;
    parahNames: string[];
    totalErrors: number;
    qualityBreakdown: { AALA: number; BEHTAR: number; KAMZOR: number };
  };
  teacherComments: { date: string; note: string }[];
  examResults: {
    id: string;
    examTitle: string;
    examDate: string;
    totalMarks: number;
    totalObtained: number;
    percentage: number;
    grade: string;
    examinerNote?: string;
  }[];
  diaryEntries: any[];
}

interface ClassReportData {
  className: string;
  teacherNames: string[];
  studentCount: number;
  attendance: {
    totalWorkingDays: number;
    totalPresent: number;
    totalAbsent: number;
    totalLeave: number;
    totalHoliday: number;
    percentage: number;
  };
  workCompletion: {
    totalPresentDays: number;
    completeWorkDays: number;
    percentage: number;
  };
  examGrades: {
    examTitle: string;
    examDate: string;
    totalStudents: number;
    gradeBreakdown: Record<string, number>;
  }[];
  madrasa: { id: string; name: string; address?: string; city?: string; phone?: string };
  period: { type: string; from: string; to: string };
}

function ReportsSkeleton() {
  const { dir } = useTranslation();
  return (
    <div className="space-y-8" dir={dir}>
      <Skeleton className="h-8 w-32" />
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
      </div>
      <Skeleton className="h-64 w-full" />
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// PROFESSIONAL REPORT CARD (Printable - Individual)
// ═══════════════════════════════════════════════════════════════
function ProfessionalReport({ report, reportType }: { report: ReportData; reportType: string }) {
  const { t, dir, isUrdu } = useTranslation();
  const formatDate = (d: string) => {
    return new Date(d).toLocaleDateString("ur-PK", {
      year: "numeric", month: "long", day: "numeric",
    });
  };

  const formatShortDate = (d: string) => {
    return new Date(d).toLocaleDateString("ur-PK", {
      year: "numeric", month: "2-digit", day: "2-digit",
    });
  };

  const s = report.student;
  const att = report.attendance;
  const periodLabel = reportType === "weekly" ? t("reports.weekly") : reportType === "yearly" ? t("reports.yearly") : t("reports.monthly");

  return (
    <div className="report-card" dir={dir} style={isUrdu ? urdu : undefined}>
      <div className="report-ornamental-top">
        <div className="ornament-line" />
        <div className="ornament-diamond">◆</div>
        <div className="ornament-line" />
      </div>

      <div className="report-header">
        <h1 className="report-madrasa-name">{s.madrasa?.name || t("reports.madrasa")}</h1>
        {s.madrasa?.address && (
          <p className="report-madrasa-detail">
            {s.madrasa.address}{s.madrasa.city ? `${isUrdu ? "، " : ", "}${s.madrasa.city}` : ""}
          </p>
        )}
        {s.madrasa?.phone && (
          <p className="report-madrasa-detail" dir="ltr" style={{ textAlign: "center" }}>
            {s.madrasa.phone}
          </p>
        )}
        <div className="report-title-divider">
          <span className="divider-line" />
          <span className="divider-icon">❊</span>
          <span className="divider-line" />
        </div>
        <h2 className="report-title">
          {periodLabel} {t("reports.performanceReport")}
        </h2>
        <p className="report-period">
          ({formatDate(report.period.from)} — {formatDate(report.period.to)})
        </p>
      </div>

      <table className="report-table info-table">
        <tbody>
          <tr>
            <td className="info-label">{t("reports.studentName")}</td>
            <td className="info-value bold">{s.name}</td>
            <td className="info-label">{t("reports.rollNumber")}</td>
            <td className="info-value" dir="ltr">{s.rollNumber}</td>
          </tr>
          <tr>
            <td className="info-label">{t("reports.fatherName")}</td>
            <td className="info-value">{s.fatherName}</td>
            <td className="info-label">{t("reports.className")}</td>
            <td className="info-value">{s.currentClass?.name || "—"}</td>
          </tr>
          <tr>
            <td className="info-label">{t("reports.teacher")}</td>
            <td className="info-value" colSpan={3}>{s.teacherNames.length > 0 ? s.teacherNames.join(isUrdu ? "، " : ", ") : "—"}</td>
          </tr>
        </tbody>
      </table>

      <div className="report-section">
        <div className="section-header">
          <span className="section-icon">●</span>
          <span className="section-title">{t("reports.attendance")}</span>
        </div>
        <table className="report-table data-table">
          <thead>
            <tr>
              <th>{t("reports.totalDays")}</th>
              <th>{t("reports.holidays")}</th>
              <th>{t("reports.workingDays")}</th>
              <th>{t("reports.present")}</th>
              <th>{t("reports.absent")}</th>
              <th>{t("reports.leave")}</th>
              <th>{t("reports.attendancePercent")}</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>{att.total}</td>
              <td>{att.holiday}</td>
              <td>{att.workingDays}</td>
              <td className="text-present">{att.present}</td>
              <td className="text-absent">{att.absent}</td>
              <td className="text-leave">{att.leave}</td>
              <td className="highlight-col bold">
                <span className={`percentage-badge ${att.percentage >= 75 ? "good" : att.percentage >= 50 ? "average" : "poor"}`}>
                  {att.percentage}%
                </span>
              </td>
            </tr>
          </tbody>
        </table>
        <div className="work-summary-row">
          <span className="work-summary-label">{t("reports.attendancePercent")}:</span>
          <span className="work-summary-value">
            <span className={`percentage-badge ${att.percentage >= 75 ? "good" : att.percentage >= 50 ? "average" : "poor"}`}>
              {att.percentage}%
            </span>
          </span>
        </div>
      </div>

      <div className="report-section">
        <div className="section-header">
          <span className="section-icon">●</span>
          <span className="section-title">{t("reports.academicPerformance")}</span>
        </div>
        <table className="report-table data-table">
          <thead>
            <tr>
              <th>{t("reports.details")}</th>
              <th>{t("reports.totalDays")}</th>
              <th>{t("reports.totalAyahsParas")}</th>
              <th>{t("reports.errors")}</th>
              <th>{t("reports.aala")}</th>
              <th>{t("reports.behtar")}</th>
              <th>{t("reports.kamzor")}</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className="detail-label">{t("reports.sabaq")}</td>
              <td>{report.sabaq.totalEntries}</td>
              <td>
                {report.sabaq.totalAyahs} {t("reports.ayahs")}
                {report.sabaq.completedSurahs.length > 0 && (
                  <span className="completed-surahs">
                    {" "}({report.sabaq.completedSurahs.join(isUrdu ? "، " : ", ")})
                  </span>
                )}
              </td>
              <td>{report.sabaq.totalErrors}</td>
              <td className="text-quality-aala">{report.sabaq.qualityBreakdown.AALA}</td>
              <td className="text-quality-behtar">{report.sabaq.qualityBreakdown.BEHTAR}</td>
              <td className="text-quality-kamzor">{report.sabaq.qualityBreakdown.KAMZOR}</td>
            </tr>
            <tr>
              <td className="detail-label">{t("reports.sabqi")}</td>
              <td>{report.sabqi.totalDelivered} / {report.sabqi.totalDelivered + report.sabqi.totalNotDelivered}</td>
              <td>—</td>
              <td>{report.sabqi.totalErrors}</td>
              <td className="text-quality-aala">{report.sabqi.qualityBreakdown.AALA}</td>
              <td className="text-quality-behtar">{report.sabqi.qualityBreakdown.BEHTAR}</td>
              <td className="text-quality-kamzor">{report.sabqi.qualityBreakdown.KAMZOR}</td>
            </tr>
            <tr>
              <td className="detail-label">{t("reports.manzil")}</td>
              <td>{report.manzil.totalEntries}</td>
              <td>
                {report.manzil.totalParas} {t("reports.paras")}
                {report.manzil.parahNames.length > 0 && (
                  <span className="completed-surahs">
                    {" "}({report.manzil.parahNames.join(isUrdu ? "، " : ", ")})
                  </span>
                )}
              </td>
              <td>{report.manzil.totalErrors}</td>
              <td className="text-quality-aala">{report.manzil.qualityBreakdown.AALA}</td>
              <td className="text-quality-behtar">{report.manzil.qualityBreakdown.BEHTAR ?? 0}</td>
              <td className="text-quality-kamzor">{report.manzil.qualityBreakdown.KAMZOR}</td>
            </tr>
          </tbody>
        </table>

        <div className="work-summary-row">
          <span className="work-summary-label">{t("reports.workCompleteDays")}</span>
          <span className="work-summary-value">{report.completeWorkDays} {t("reports.days")}</span>
        </div>
      </div>

      {report.teacherComments.length > 0 && (
        <div className="report-section">
          <div className="section-header">
            <span className="section-icon">●</span>
            <span className="section-title">{t("reports.teacherComment")}</span>
          </div>
          <div className="comments-list">
            {report.teacherComments.map((c, i) => (
              <div key={i} className="comment-item">
                <span className="comment-date">({formatShortDate(c.date)})</span>
                <span className="comment-text">{c.note}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {report.examResults.length > 0 && (
        <div className="report-section">
          <div className="section-header">
            <span className="section-icon">●</span>
            <span className="section-title">{t("reports.examInfo")}</span>
          </div>
          <table className="report-table data-table exam-table">
            <thead>
              <tr>
                <th>{t("reports.exam")}</th>
                <th>{t("reports.date")}</th>
                <th>{t("reports.marksObtained")}</th>
                <th>{t("reports.totalMarks")}</th>
                <th>{t("reports.percentage")}</th>
                <th>{t("reports.grade")}</th>
              </tr>
            </thead>
            <tbody>
              {report.examResults.map((result, idx) => (
                <tr key={idx}>
                  <td className="detail-label">{result.examTitle}</td>
                  <td dir="ltr">{formatShortDate(result.examDate)}</td>
                  <td className="bold">{result.totalObtained}</td>
                  <td>{result.totalMarks}</td>
                  <td className={`bold ${result.percentage >= 60 ? "text-present" : "text-absent"}`}>
                    {result.percentage}%
                  </td>
                  <td>
                    <span className={`grade-badge ${result.percentage >= 70 ? "grade-good" : result.percentage >= 50 ? "grade-average" : "grade-poor"}`}>
                      {result.grade}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {report.examResults.some(r => r.examinerNote) && (
            <div className="comments-list" style={{ marginTop: "8px" }}>
              {report.examResults.filter(r => r.examinerNote).map((result, i) => (
                <div key={i} className="comment-item">
                  <span className="comment-label">{t("reports.examinerComment")} ({result.examTitle}):</span>
                  <span className="comment-text">{result.examinerNote}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="report-footer">
        <div className="signature-area">
          <div className="signature-block">
            <div className="signature-line" />
            <span className="signature-label">{t("reports.teacherSignature")}</span>
          </div>
          <div className="stamp-area">
            <div className="stamp-box">
              <span className="stamp-text">{t("reports.stamp")}</span>
            </div>
          </div>
          <div className="signature-block">
            <div className="signature-line" />
            <span className="signature-label">{t("reports.nazimSignature")}</span>
          </div>
        </div>
        <div className="report-footer-note">
          <span>{t("reports.footerPrayer")}</span>
        </div>
      </div>

      <div className="report-ornamental-bottom">
        <div className="ornament-line" />
        <div className="ornament-diamond">◆</div>
        <div className="ornament-line" />
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// CLASS REPORT CARD (Printable)
// ═══════════════════════════════════════════════════════════════
function ClassReportCard({ data }: { data: ClassReportData }) {
  const { t, dir, isUrdu } = useTranslation();
  const formatDate = (d: string) => {
    return new Date(d).toLocaleDateString("ur-PK", {
      year: "numeric", month: "long", day: "numeric",
    });
  };

  const att = data.attendance;
  const wc = data.workCompletion;

  // Attendance bar color helper
  const attendanceBarClass = (pct: number) =>
    pct >= 75 ? "high" : pct >= 50 ? "medium" : "low";

  return (
    <div className="report-card" dir={dir} style={{ ...(isUrdu ? urdu : {}), position: "relative" as const }}>
      {/* Watermark */}
      {data.madrasa?.name && (
        <div className="report-watermark no-print" aria-hidden="true">{data.madrasa.name}</div>
      )}
      <div className="report-ornamental-top">
        <div className="ornament-line" />
        <div className="ornament-diamond">◆</div>
        <div className="ornament-line" />
      </div>

      <div className="report-header class-report-header-gradient">
        <div style={{ display: "flex", alignItems: "center", justifyContent: "center" }}>
          <span className="report-school-badge"><Users className="h-5 w-5 text-blue-700 dark:text-blue-400" /></span>
          <h1 className="report-madrasa-name">{data.madrasa?.name || t("reports.madrasa")}</h1>
        </div>
        {data.madrasa?.address && (
          <p className="report-madrasa-detail">
            {data.madrasa.address}{data.madrasa.city ? `${isUrdu ? "، " : ", "}${data.madrasa.city}` : ""}
          </p>
        )}
        {data.madrasa?.phone && (
          <p className="report-madrasa-detail" dir="ltr" style={{ textAlign: "center" }}>
            {data.madrasa.phone}
          </p>
        )}
        <div className="report-title-divider">
          <span className="divider-line" />
          <span className="divider-icon">❊</span>
          <span className="divider-line" />
        </div>
        <h2 className="report-title">{t("reports.classReport")}</h2>
        <p className="report-period">
          ({formatDate(data.period.from)} — {formatDate(data.period.to)})
        </p>
      </div>

      <table className="report-table info-table">
        <tbody>
          <tr>
            <td className="info-label">{t("reports.className")}</td>
            <td className="info-value bold">{data.className}</td>
            <td className="info-label">{t("reports.studentCount")}</td>
            <td className="info-value bold">{data.studentCount}</td>
          </tr>
          <tr>
            <td className="info-label">{t("reports.teacher")}</td>
            <td className="info-value" colSpan={3}>
              {data.teacherNames.length > 0 ? data.teacherNames.join(isUrdu ? "، " : ", ") : "—"}
            </td>
          </tr>
        </tbody>
      </table>

      {/* Attendance Section */}
      <div className="report-section report-section-enter">
        <div className="section-header">
          <span className="section-icon" style={{ color: "#3b82f6" }}>✅</span>
          <span className="section-title">{t("reports.attendanceRatio")}</span>
        </div>
        {att.totalWorkingDays > 0 ? (
          <>
            {/* Visual attendance bar */}
            <div style={{ marginBottom: "8px", padding: "0 4px" }}>
              <div className="report-attendance-bar">
                <div
                  className={`report-attendance-bar-fill ${attendanceBarClass(att.percentage)}`}
                  style={{ width: `${Math.min(att.percentage, 100)}%` }}
                />
              </div>
              <div className="flex justify-between text-[10px] mt-0.5 text-gray-500 dark:text-gray-400">
                <span>0%</span>
                <span className={att.percentage >= 75 ? "text-emerald-600 dark:text-emerald-400" : att.percentage >= 50 ? "text-amber-600 dark:text-amber-400" : "text-red-600 dark:text-red-400"} style={{ fontWeight: 600 }}>{att.percentage}%</span>
                <span>100%</span>
              </div>
            </div>
          <div className="report-inner-card">
          <table className="report-table data-table">
            <thead>
              <tr>
                <th>{t("reports.workingDays")}</th>
                <th>{t("reports.totalAttendance")}</th>
                <th>{t("reports.totalAbsence")}</th>
                <th>{t("reports.totalLeaves")}</th>
                <th>{t("reports.holidays")}</th>
                <th>{t("reports.attendancePercent")}</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>{att.totalWorkingDays}</td>
                <td className="text-present">{att.totalPresent}</td>
                <td className="text-absent">{att.totalAbsent}</td>
                <td className="text-leave">{att.totalLeave}</td>
                <td>{att.totalHoliday}</td>
                <td className="highlight-col bold">
                  <span className={`percentage-badge ${att.percentage >= 75 ? "good" : att.percentage >= 50 ? "average" : "poor"}`}>
                    {att.percentage}%
                  </span>
                </td>
              </tr>
            </tbody>
          </table>
          </div>
          </>
        ) : (
          <div className="no-data-msg">{t("reports.noAttendanceData")}</div>
        )}
      </div>

      {/* Work Completion Section */}
      <div className="report-section report-section-enter">
        <div className="section-header">
          <span className="section-icon" style={{ color: "#8b5cf6" }}>📈</span>
          <span className="section-title">{t("reports.workCompletionRatio")}</span>
        </div>
        {wc.totalPresentDays > 0 ? (
          <div className="report-inner-card">
          <table className="report-table data-table">
            <thead>
              <tr>
                <th>{t("reports.totalPresentDays")}</th>
                <th>{t("reports.workCompleteDaysLabel")}</th>
                <th>{t("reports.workCompletePercent")}</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>{wc.totalPresentDays}</td>
                <td className="text-present">{wc.completeWorkDays}</td>
                <td className="highlight-col bold">
                  <span className={`percentage-badge ${wc.percentage >= 75 ? "good" : wc.percentage >= 50 ? "average" : "poor"}`}>
                    {wc.percentage}%
                  </span>
                </td>
              </tr>
            </tbody>
          </table>
          </div>
        ) : (
          <div className="no-data-msg">{t("reports.noDiaryData")}</div>
        )}
      </div>

      {/* Exam Grades Section */}
      {data.examGrades.length > 0 && (
        <div className="report-section report-section-enter">
          <div className="section-header">
            <span className="section-icon" style={{ color: "#f59e0b" }}>📝</span>
            <span className="section-title">{t("reports.examGradePercent")}</span>
          </div>
          {data.examGrades.map((exam, idx) => {
            const total = Object.values(exam.gradeBreakdown).reduce((s, v) => s + v, 0);
            const aPlusPct = total > 0 ? Math.round(((exam.gradeBreakdown["A+"] || 0) / total) * 100) : 0;
            const aPct = total > 0 ? Math.round(((exam.gradeBreakdown["A"] || 0) / total) * 100) : 0;
            const bPct = total > 0 ? Math.round(((exam.gradeBreakdown["B"] || 0) / total) * 100) : 0;
            const cPct = total > 0 ? Math.round(((exam.gradeBreakdown["C"] || 0) / total) * 100) : 0;
            const dPct = total > 0 ? Math.round(((exam.gradeBreakdown["D"] || 0) / total) * 100) : 0;
            const fPct = total > 0 ? Math.round(((exam.gradeBreakdown["F"] || 0) / total) * 100) : 0;
            return (
              <div key={idx} style={{ marginBottom: idx < data.examGrades.length - 1 ? "12px" : 0 }}>
                <div className="work-summary-row" style={{ marginBottom: "6px" }}>
                  <span className="work-summary-label">{exam.examTitle}</span>
                  <span className="work-summary-value" style={{ fontSize: "12px" }}>
                    {t("reports.students")}: {exam.totalStudents}
                  </span>
                </div>
                {/* Grade distribution visual bars */}
                {total > 0 && (
                  <div style={{ display: "flex", height: "8px", borderRadius: "4px", overflow: "hidden", background: "#e5e7eb", marginBottom: "8px" }}>
                    {aPlusPct > 0 && <div className="grade-dist-bar grade-dist-bar-a-plus" style={{ width: `${aPlusPct}%` }} title={`A+: ${aPlusPct}%`} />}
                    {aPct > 0 && <div className="grade-dist-bar grade-dist-bar-a" style={{ width: `${aPct}%` }} title={`A: ${aPct}%`} />}
                    {bPct > 0 && <div className="grade-dist-bar grade-dist-bar-b" style={{ width: `${bPct}%` }} title={`B: ${bPct}%`} />}
                    {cPct > 0 && <div className="grade-dist-bar grade-dist-bar-c" style={{ width: `${cPct}%` }} title={`C: ${cPct}%`} />}
                    {dPct > 0 && <div className="grade-dist-bar grade-dist-bar-d" style={{ width: `${dPct}%` }} title={`D: ${dPct}%`} />}
                    {fPct > 0 && <div className="grade-dist-bar grade-dist-bar-f" style={{ width: `${fPct}%` }} title={`F: ${fPct}%`} />}
                  </div>
                )}
                <div className="report-inner-card">
                <table className="report-table data-table">
                  <thead>
                    <tr>
                      <th>{t("reports.grade")}</th>
                      <th>{t("reports.excellent")}</th>
                      <th>{t("reports.veryGood")}</th>
                      <th>{t("reports.good")}</th>
                      <th>{t("reports.average")}</th>
                      <th>{t("reports.pass")}</th>
                      <th>{t("reports.fail")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td className="detail-label">{t("reports.count")}</td>
                      <td className="text-quality-aala">{exam.gradeBreakdown["A+"] || 0}</td>
                      <td className="text-present">{exam.gradeBreakdown["A"] || 0}</td>
                      <td>{exam.gradeBreakdown["B"] || 0}</td>
                      <td>{exam.gradeBreakdown["C"] || 0}</td>
                      <td className="text-quality-behtar">{exam.gradeBreakdown["D"] || 0}</td>
                      <td className="text-absent">{exam.gradeBreakdown["F"] || 0}</td>
                    </tr>
                    <tr>
                      <td className="detail-label">{t("reports.percentage")}</td>
                      <td className="text-quality-aala">{aPlusPct}%</td>
                      <td className="text-present">{aPct}%</td>
                      <td>{bPct}%</td>
                      <td>{cPct}%</td>
                      <td className="text-quality-behtar">{dPct}%</td>
                      <td className="text-absent">{fPct}%</td>
                    </tr>
                  </tbody>
                </table>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div className="report-footer">
        <div className="signature-area" style={{ paddingTop: "20px" }}>
          <div className="signature-block">
            <div className="signature-dotted-line" />
            <span className="signature-label">{t("reports.teacherSignature")}</span>
          </div>
          <div className="stamp-area">
            <div className="stamp-box">
              <span className="stamp-text">{t("reports.stamp")}</span>
            </div>
          </div>
          <div className="signature-block">
            <div className="signature-dotted-line" />
            <span className="signature-label">{t("reports.nazimSignature")}</span>
          </div>
        </div>
        <div className="report-footer-note">
          <span>{t("reports.footerPrayer")}</span>
        </div>
      </div>

      <div className="report-ornamental-bottom">
        <div className="ornament-line" />
        <div className="ornament-diamond">◆</div>
        <div className="ornament-line" />
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// INDIVIDUAL REPORT CARD (A4 format, parent-portal-like, no messages)
// ═══════════════════════════════════════════════════════════════
function IndividualReportCard({ report, reportType }: { report: ReportData; reportType: string }) {
  const { t, dir, isUrdu } = useTranslation();
  const s = report?.student;
  const att = report?.attendance || { total: 0, present: 0, absent: 0, leave: 0, holiday: 0, workingDays: 0, percentage: 0 };
  const periodLabel = reportType === "weekly" ? t("reports.weekly") : reportType === "yearly" ? t("reports.yearly") : t("reports.monthly");
  const noDataMsg = t("reports.noData");

  if (!s) {
    return (
      <div className="report-card" dir={dir} style={isUrdu ? urdu : undefined}>
        <div className="no-data-msg" style={{ padding: "40px 20px" }}>{noDataMsg}</div>
      </div>
    );
  }

  const formatDate = (d: string) => {
    try {
      return new Date(d).toLocaleDateString("ur-PK", {
        year: "numeric", month: "long", day: "numeric",
      });
    } catch {
      return d;
    }
  };

  // Monthly ratios (calculated from report data)
  const attendancePct = att?.percentage || 0;
  const workCompletionPct = (att?.workingDays || 0) > 0
    ? Math.round(((report?.completeWorkDays || 0) / att.workingDays) * 100)
    : 0;
  const avgDailyAyat = (att?.present || 0) > 0
    ? ((report?.sabaq?.totalAyahs || 0) / att.present).toFixed(1)
    : "0";

  // Check if student has any data at all
  const hasAnyData =
    (att?.workingDays || 0) > 0 ||
    (report?.sabaq?.totalEntries || 0) > 0 ||
    (report?.sabqi?.totalDelivered || 0) > 0 ||
    (report?.manzil?.totalEntries || 0) > 0 ||
    (report?.examResults?.length || 0) > 0 ||
    (report?.teacherComments?.length || 0) > 0;

  // Attendance bar color helper
  const attendanceBarClass = (pct: number) =>
    pct >= 75 ? "high" : pct >= 50 ? "medium" : "low";

  return (
    <div className="report-card individual-report-card" dir={dir} style={{ ...(isUrdu ? urdu : {}), position: "relative" as const }}>
      {/* Watermark */}
      {s.madrasa?.name && (
        <div className="report-watermark no-print" aria-hidden="true">{s.madrasa.name}</div>
      )}
      <div className="report-ornamental-top">
        <div className="ornament-line" />
        <div className="ornament-diamond">◆</div>
        <div className="ornament-line" />
      </div>

      <div className="report-header report-header-gradient">
        <div style={{ display: "flex", alignItems: "center", justifyContent: "center" }}>
          <span className="report-school-badge"><GraduationCap className="h-5 w-5 text-emerald-700 dark:text-emerald-400" /></span>
          <h1 className="report-madrasa-name">{s.madrasa?.name || t("reports.madrasa")}</h1>
        </div>
        {s.madrasa?.address && (
          <p className="report-madrasa-detail">
            {s.madrasa.address}{s.madrasa.city ? `${isUrdu ? "، " : ", "}${s.madrasa.city}` : ""}
          </p>
        )}
        {s.madrasa?.phone && (
          <p className="report-madrasa-detail" dir="ltr" style={{ textAlign: "center" }}>
            {s.madrasa.phone}
          </p>
        )}
        <div className="report-title-divider">
          <span className="divider-line" />
          <span className="divider-icon">❊</span>
          <span className="divider-line" />
        </div>
        <h2 className="report-title">{t("reports.individualReportTitle")}</h2>
        <p className="report-period">
          ({formatDate(report.period.from)} — {formatDate(report.period.to)})
        </p>
      </div>

      {/* Student Info */}
      <table className="report-table info-table">
        <tbody>
          <tr>
            <td className="info-label">{t("reports.studentName")}</td>
            <td className="info-value bold">{s.name}</td>
            <td className="info-label">{t("reports.fatherName")}</td>
            <td className="info-value">{s.fatherName}</td>
          </tr>
          <tr>
            <td className="info-label">{t("reports.className")}</td>
            <td className="info-value">{s.currentClass?.name || "—"}</td>
            <td className="info-label">{t("reports.teacher")}</td>
            <td className="info-value">{s.teacherNames.length > 0 ? s.teacherNames.join(isUrdu ? "، " : ", ") : "—"}</td>
          </tr>
        </tbody>
      </table>

      {/* No Data Banner */}
      {!hasAnyData && (
        <div className="report-section">
          <div className="no-data-banner">
            <div className="no-data-banner-icon">📋</div>
            <p className="no-data-banner-title">
              {t("reports.noDataBanner")}
            </p>
            <p className="no-data-banner-desc">
              {t("reports.noDataBannerDesc")}
            </p>
          </div>
        </div>
      )}

      {/* Monthly Ratios */}
      <div className="report-section report-section-enter">
        <div className="section-header">
          <span className="section-icon" style={{ color: "#10b981" }}>📊</span>
          <span className="section-title">{t("reports.monthlyRatios")}</span>
        </div>
        <div className="individual-ratios-grid">
          <div className="ratio-item ratio-emerald">
            <div className="ratio-icon-wrap bg-emerald-100 dark:bg-emerald-900/30">
              <ClipboardCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            </div>
            <div className="ratio-text">
              <span className="ratio-label">{t("reports.attendanceRatio")}</span>
              <span className={`ratio-value ${attendancePct >= 75 ? "text-emerald-600 dark:text-emerald-400" : attendancePct >= 50 ? "text-amber-600 dark:text-amber-400" : "text-red-600 dark:text-red-400"}`}>{attendancePct}%</span>
            </div>
            <div className="ratio-bar-wrap">
              <div className={`ratio-bar ${attendancePct >= 75 ? "ratio-good" : attendancePct >= 50 ? "ratio-average" : "ratio-poor"}`} style={{ width: `${Math.min(attendancePct, 100)}%` }} />
            </div>
            <span className={`ratio-pct-label ${attendancePct >= 75 ? "text-emerald-600 dark:text-emerald-400" : attendancePct >= 50 ? "text-amber-600 dark:text-amber-400" : "text-red-600 dark:text-red-400"}`}>{attendancePct}%</span>
          </div>
          <div className="ratio-item ratio-blue">
            <div className="ratio-icon-wrap bg-blue-100 dark:bg-blue-900/30">
              <BookOpen className="h-4 w-4 text-blue-600 dark:text-blue-400" />
            </div>
            <div className="ratio-text">
              <span className="ratio-label">{t("reports.dailySabaqAyahs")}</span>
              <span className="ratio-value text-blue-600 dark:text-blue-400">{avgDailyAyat}</span>
            </div>
            <div className="ratio-bar-wrap">
              <div className="ratio-bar ratio-good" style={{ width: `${Math.min(Number(avgDailyAyat) * 10, 100)}%` }} />
            </div>
            <span className="ratio-pct-label text-blue-600 dark:text-blue-400">{avgDailyAyat}</span>
          </div>
          <div className="ratio-item ratio-purple">
            <div className="ratio-icon-wrap bg-purple-100 dark:bg-purple-900/30">
              <TrendingUp className="h-4 w-4 text-purple-600 dark:text-purple-400" />
            </div>
            <div className="ratio-text">
              <span className="ratio-label">{t("reports.workCompletionRatio")}</span>
              <span className={`ratio-value ${workCompletionPct >= 75 ? "text-emerald-600 dark:text-emerald-400" : workCompletionPct >= 50 ? "text-amber-600 dark:text-amber-400" : "text-red-600 dark:text-red-400"}`}>{workCompletionPct}%</span>
            </div>
            <div className="ratio-bar-wrap">
              <div className={`ratio-bar ${workCompletionPct >= 75 ? "ratio-good" : workCompletionPct >= 50 ? "ratio-average" : "ratio-poor"}`} style={{ width: `${Math.min(workCompletionPct, 100)}%` }} />
            </div>
            <span className={`ratio-pct-label ${workCompletionPct >= 75 ? "text-emerald-600 dark:text-emerald-400" : workCompletionPct >= 50 ? "text-amber-600 dark:text-amber-400" : "text-red-600 dark:text-red-400"}`}>{workCompletionPct}%</span>
          </div>
        </div>
      </div>

      {/* Total Sabaq & Manzil */}
      <div className="report-section report-section-enter">
        <div className="section-header">
          <span className="section-icon" style={{ color: "#14b8a6" }}>📖</span>
          <span className="section-title">{t("reports.totalSabaqManzil")}</span>
        </div>
        <div className="individual-stats-grid">
          <div className="stat-box stat-teal">
            <div className="stat-icon-wrap bg-teal-100 dark:bg-teal-900/30">
              <BookOpen className="h-5 w-5 text-teal-600 dark:text-teal-400" />
            </div>
            <div className="stat-value text-teal-600 dark:text-teal-400">{report.sabaq?.totalAyahs ?? 0}</div>
            <div className="stat-label">{t("reports.sabaq")} {t("reports.ayahs")}</div>
          </div>
          <div className="stat-box stat-orange">
            <div className="stat-icon-wrap bg-orange-100 dark:bg-orange-900/30">
              <GraduationCap className="h-5 w-5 text-orange-600 dark:text-orange-400" />
            </div>
            <div className="stat-value text-orange-600 dark:text-orange-400">{report.manzil?.totalParas ?? 0}</div>
            <div className="stat-label">{t("reports.manzil")} {t("reports.paras")}</div>
          </div>
        </div>
      </div>

      {/* Attendance Table */}
      <div className="report-section report-section-enter">
        <div className="section-header">
          <span className="section-icon" style={{ color: "#3b82f6" }}>✅</span>
          <span className="section-title">{t("reports.attendance")}</span>
        </div>
        {att.workingDays > 0 ? (
          <>
            {/* Visual attendance bar */}
            <div style={{ marginBottom: "8px", padding: "0 4px" }}>
              <div className="report-attendance-bar">
                <div
                  className={`report-attendance-bar-fill ${attendanceBarClass(att.percentage)}`}
                  style={{ width: `${Math.min(att.percentage, 100)}%` }}
                />
              </div>
              <div className="flex justify-between text-[10px] mt-0.5 text-gray-500 dark:text-gray-400">
                <span>0%</span>
                <span className={att.percentage >= 75 ? "text-emerald-600 dark:text-emerald-400" : att.percentage >= 50 ? "text-amber-600 dark:text-amber-400" : "text-red-600 dark:text-red-400"} style={{ fontWeight: 600 }}>{att.percentage}%</span>
                <span>100%</span>
              </div>
            </div>
          <table className="report-table data-table">
            <thead>
              <tr>
                <th>{t("reports.totalDays")}</th>
                <th>{t("reports.holidays")}</th>
                <th>{t("reports.workingDays")}</th>
                <th>{t("reports.present")}</th>
                <th>{t("reports.absent")}</th>
                <th>{t("reports.leave")}</th>
                <th>{t("reports.attendancePercent")}</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>{att.total}</td>
                <td>{att.holiday}</td>
                <td>{att.workingDays}</td>
                <td className="text-present">{att.present}</td>
                <td className="text-absent">{att.absent}</td>
                <td className="text-leave">{att.leave}</td>
                <td className="highlight-col bold">
                  <span className={`percentage-badge ${att.percentage >= 75 ? "good" : att.percentage >= 50 ? "average" : "poor"}`}>
                    {att.percentage}%
                  </span>
                </td>
              </tr>
            </tbody>
          </table>
          <div className="work-summary-row" style={{ marginTop: "8px" }}>
            <span className="work-summary-label">{t("reports.attendancePercent")}:</span>
            <span className="work-summary-value">
              <span className={`percentage-badge ${att.percentage >= 75 ? "good" : att.percentage >= 50 ? "average" : "poor"}`}>
                {att.percentage}%
              </span>
            </span>
          </div>
          </>
        ) : (
          <div className="no-data-msg">{t("reports.noAttendanceData")}</div>
        )}
      </div>

      {/* Academic Progress Table */}
      <div className="report-section report-section-enter">
        <div className="section-header">
          <span className="section-icon" style={{ color: "#8b5cf6" }}>📚</span>
          <span className="section-title">{t("reports.academicPerformance")}</span>
        </div>
        <div className="report-inner-card">
        <table className="report-table data-table">
          <thead>
            <tr>
              <th>{t("reports.details")}</th>
              <th>{t("reports.totalDays")}</th>
              <th>{t("reports.totalAyahsParas")}</th>
              <th>{t("reports.errors")}</th>
              <th>{t("reports.aala")}</th>
              <th>{t("reports.behtar")}</th>
              <th>{t("reports.kamzor")}</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className="detail-label">{t("reports.sabaq")}</td>
              <td>{report.sabaq?.totalEntries ?? 0}</td>
              <td>{report.sabaq?.totalAyahs ?? 0} {t("reports.ayahs")}</td>
              <td>{report.sabaq?.totalErrors ?? 0}</td>
              <td className="text-quality-aala">{report.sabaq?.qualityBreakdown?.AALA ?? 0}</td>
              <td className="text-quality-behtar">{report.sabaq?.qualityBreakdown?.BEHTAR ?? 0}</td>
              <td className="text-quality-kamzor">{report.sabaq?.qualityBreakdown?.KAMZOR ?? 0}</td>
            </tr>
            <tr>
              <td className="detail-label">{t("reports.sabqi")}</td>
              <td>{report.sabqi?.totalDelivered ?? 0} / {(report.sabqi?.totalDelivered ?? 0) + (report.sabqi?.totalNotDelivered ?? 0)}</td>
              <td>—</td>
              <td>{report.sabqi?.totalErrors ?? 0}</td>
              <td className="text-quality-aala">{report.sabqi?.qualityBreakdown?.AALA ?? 0}</td>
              <td className="text-quality-behtar">{report.sabqi?.qualityBreakdown?.BEHTAR ?? 0}</td>
              <td className="text-quality-kamzor">{report.sabqi?.qualityBreakdown?.KAMZOR ?? 0}</td>
            </tr>
            <tr>
              <td className="detail-label">{t("reports.manzil")}</td>
              <td>{report.manzil?.totalEntries ?? 0}</td>
              <td>{report.manzil?.totalParas ?? 0} {t("reports.paras")}</td>
              <td>{report.manzil?.totalErrors ?? 0}</td>
              <td className="text-quality-aala">{report.manzil?.qualityBreakdown?.AALA ?? 0}</td>
              <td className="text-quality-behtar">{report.manzil?.qualityBreakdown?.BEHTAR ?? 0}</td>
              <td className="text-quality-kamzor">{report.manzil?.qualityBreakdown?.KAMZOR ?? 0}</td>
            </tr>
          </tbody>
        </table>
        </div>
        <div className="work-summary-row">
          <span className="work-summary-label">{t("reports.workCompleteDays")}</span>
          <span className="work-summary-value">{report?.completeWorkDays ?? 0} {t("reports.days")}</span>
        </div>

        {/* Quality Distribution Mini-Chart */}
        {(() => {
          const aala = (report.sabaq?.qualityBreakdown?.AALA ?? 0) + (report.sabqi?.qualityBreakdown?.AALA ?? 0) + (report.manzil?.qualityBreakdown?.AALA ?? 0);
          const behtar = (report.sabaq?.qualityBreakdown?.BEHTAR ?? 0) + (report.sabqi?.qualityBreakdown?.BEHTAR ?? 0) + (report.manzil?.qualityBreakdown?.BEHTAR ?? 0);
          const kamzor = (report.sabaq?.qualityBreakdown?.KAMZOR ?? 0) + (report.sabqi?.qualityBreakdown?.KAMZOR ?? 0) + (report.manzil?.qualityBreakdown?.KAMZOR ?? 0);
          const total = aala + behtar + kamzor;
          if (total === 0) return null;
          const aalaPct = Math.round((aala / total) * 100);
          const behtarPct = Math.round((behtar / total) * 100);
          const kamzorPct = Math.round((kamzor / total) * 100);
          return (
            <div className="quality-distribution" style={{ padding: "8px 20px", marginTop: "8px" }}>
              <div className="section-header" style={{ margin: "0 -20px 8px", padding: "4px 20px" }}>
                <span className="section-icon" style={{ color: "#f59e0b" }}>🏆</span>
                <span className="section-title">{t("reports.qualityDistribution")}</span>
              </div>
              {/* Stacked bar */}
              <div style={{ display: "flex", height: "14px", borderRadius: "7px", overflow: "hidden", background: "#e5e5e5" }}>
                {aalaPct > 0 && (
                  <div style={{ width: `${aalaPct}%`, background: "linear-gradient(90deg, #34d399, #10b981)", transition: "width 0.6s ease" }} title={`${t("reports.aala")}: ${aala} (${aalaPct}%)`} />
                )}
                {behtarPct > 0 && (
                  <div style={{ width: `${behtarPct}%`, background: "linear-gradient(90deg, #fbbf24, #f59e0b)", transition: "width 0.6s ease" }} title={`${t("reports.behtar")}: ${behtar} (${behtarPct}%)`} />
                )}
                {kamzorPct > 0 && (
                  <div style={{ width: `${kamzorPct}%`, background: "linear-gradient(90deg, #f87171, #ef4444)", transition: "width 0.6s ease" }} title={`${t("reports.kamzor")}: ${kamzor} (${kamzorPct}%)`} />
                )}
              </div>
              {/* Legend */}
              <div style={{ display: "flex", justifyContent: "center", gap: "16px", marginTop: "6px", fontSize: "10px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
                  <span style={{ width: "8px", height: "8px", borderRadius: "2px", background: "#10b981", flexShrink: 0 }} />
                  <span className="text-quality-aala">{t("reports.aala")}: {aala} ({aalaPct}%)</span>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
                  <span style={{ width: "8px", height: "8px", borderRadius: "2px", background: "#f59e0b", flexShrink: 0 }} />
                  <span className="text-quality-behtar">{t("reports.behtar")}: {behtar} ({behtarPct}%)</span>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
                  <span style={{ width: "8px", height: "8px", borderRadius: "2px", background: "#ef4444", flexShrink: 0 }} />
                  <span className="text-quality-kamzor">{t("reports.kamzor")}: {kamzor} ({kamzorPct}%)</span>
                </div>
              </div>
            </div>
          );
        })()}
      </div>

      {/* Latest Exam Result */}
      {(report.examResults?.length ?? 0) > 0 && (
        <div className="report-section report-section-enter">
          <div className="section-header">
            <span className="section-icon" style={{ color: "#f59e0b" }}>📝</span>
            <span className="section-title">{t("reports.examResult")}</span>
          </div>
          <div className="report-inner-card">
          <table className="report-table data-table exam-table">
            <thead>
              <tr>
                <th>{t("reports.exam")}</th>
                <th>{t("reports.date")}</th>
                <th>{t("reports.marksObtained")}</th>
                <th>{t("reports.totalMarks")}</th>
                <th>{t("reports.percentage")}</th>
                <th>{t("reports.grade")}</th>
              </tr>
            </thead>
            <tbody>
              {report.examResults.map((result, idx) => (
                <tr key={idx}>
                  <td className="detail-label">{result.examTitle}</td>
                  <td dir="ltr">{new Date(result.examDate).toLocaleDateString("ur-PK", { year: "2-digit", month: "2-digit", day: "2-digit" })}</td>
                  <td className="bold">{result.totalObtained}</td>
                  <td>{result.totalMarks}</td>
                  <td className={`bold ${result.percentage >= 60 ? "text-present" : "text-absent"}`}>
                    {result.percentage}%
                  </td>
                  <td>
                    <span className={`grade-badge ${result.percentage >= 70 ? "grade-good" : result.percentage >= 50 ? "grade-average" : "grade-poor"}`}>
                      {result.grade}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        </div>
      )}

      <div className="report-footer">
        <div className="signature-area" style={{ paddingTop: "20px" }}>
          <div className="signature-block">
            <div className="signature-dotted-line" />
            <span className="signature-label">{t("reports.teacherSignature")}</span>
          </div>
          <div className="stamp-area">
            <div className="stamp-box">
              <span className="stamp-text">{t("reports.stamp")}</span>
            </div>
          </div>
          <div className="signature-block">
            <div className="signature-dotted-line" />
            <span className="signature-label">{t("reports.nazimSignature")}</span>
          </div>
        </div>
        <div className="report-footer-note">
          <span>{t("reports.footerPrayer")}</span>
        </div>
      </div>

      <div className="report-ornamental-bottom">
        <div className="ornament-line" />
        <div className="ornament-diamond">◆</div>
        <div className="ornament-line" />
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// MAIN REPORTS COMPONENT
// ═══════════════════════════════════════════════════════════════
export default function Reports() {
  const { data: session } = useSession();
  const { showPremiumPopup } = useAppStore();

  const user = session?.user as SessionUser | undefined;
  const madrasaId = user?.madrasaId || "";
  const isPremium = user?.isPremium || user?.madrasaIsPremium || false;
  const userRole = (user as any)?.role || "";
  const { t, dir, isUrdu } = useTranslation();

  // ── State ──
  const [classes, setClasses] = useState<ClassInfo[]>([]);
  const [students, setStudents] = useState<StudentInfo[]>([]);
  const [loading, setLoading] = useState(true);

  // ── Filters ──
  const [selectedClassId, setSelectedClassId] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedStudentId, setSelectedStudentId] = useState("");
  const [reportType, setReportType] = useState<"weekly" | "monthly" | "yearly">("monthly");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  // ── Report type: class or individual ──
  const [reportMode, setReportMode] = useState<"class" | "individual">("individual");

  // ── Step tracking for individual report ──
  const [currentStep, setCurrentStep] = useState(1); // 1=class, 2=student, 3=period, 4=generate

  // ── Report data ──
  const [report, setReport] = useState<ReportData | null>(null);
  const [classReport, setClassReport] = useState<ClassReportData | null>(null);
  const [reportLoading, setReportLoading] = useState(false);

  // ── Resolved madrasaId with fallback ──
  const resolvedMadrasaId = useMemo(() => {
    if (madrasaId) return madrasaId;
    // Fallback: try to get from session user object
    const sessionMadrasaId = (user as any)?.madrasaId;
    if (sessionMadrasaId) return sessionMadrasaId;
    return "";
  }, [madrasaId, user]);

  // ── Fetch classes & students ──
  const fetchData = useCallback(async () => {
    if (!resolvedMadrasaId) {
      setLoading(false);
      return;
    }
    try {
      const [{ data: classesData }, { data: studentsData }] = await Promise.all([
        cachedFetch<{ classes: ClassInfo[] }>(`/api/classes?madrasaId=${resolvedMadrasaId}`, { madrasaId: resolvedMadrasaId }),
        cachedFetch<{ students: StudentInfo[] }>(`/api/students?madrasaId=${resolvedMadrasaId}&isActive=true`, { madrasaId: resolvedMadrasaId }),
      ]);

      if (classesData) {
        setClasses(classesData.classes || []);
      }

      if (studentsData) {
        setStudents(studentsData.students || []);
      }
    } catch {
      toast({ title: t("reports.loadError"), variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }, [resolvedMadrasaId]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // ── Set default date range ──
  useEffect(() => {
    const today = new Date();
    const from = new Date();
    if (reportType === "weekly") {
      from.setDate(from.getDate() - 7);
    } else if (reportType === "monthly") {
      from.setDate(from.getDate() - 30);
    } else if (reportType === "yearly") {
      from.setDate(from.getDate() - 365);
    }
    setFromDate(from.toISOString().split("T")[0]);
    setToDate(today.toISOString().split("T")[0]);
  }, [reportType]);

  // ── Filter students ──
  const filteredStudents = students.filter((s) => {
    const matchesClass = !selectedClassId || s.currentClassId === selectedClassId;
    const matchesSearch =
      !searchQuery ||
      s.name.includes(searchQuery) ||
      s.fatherName.includes(searchQuery);
    return matchesClass && matchesSearch;
  });

  // ── Generate report ──
  const handleGenerate = async () => {
    // Reports is a premium feature — require premium access
    if (!isPremium) {
      showPremiumPopup(t("reports.title"));
      return;
    }

    if (reportMode === "individual") {
      if (!selectedStudentId || selectedStudentId === "__none") {
        toast({ title: t("reports.selectStudent"), variant: "destructive" });
        return;
      }
      if (!selectedClassId) {
        toast({ title: t("reports.selectClass"), variant: "destructive" });
        return;
      }
    } else {
      if (!selectedClassId || selectedClassId === "__all") {
        toast({ title: t("reports.selectClass"), variant: "destructive" });
        return;
      }
    }

    setReportLoading(true);
    try {
      const params = new URLSearchParams({
        type: reportType,
      });

      // Set date range
      if (fromDate) params.set("from", fromDate);
      if (toDate) params.set("to", toDate);

      if (reportMode === "individual") {
        params.set("studentId", selectedStudentId);
        setClassReport(null);
      } else {
        params.set("classId", selectedClassId);
        setReport(null);
      }

      const { data } = await cachedFetch<any>(`/api/reports?${params}`, { madrasaId: resolvedMadrasaId });

      if (!data) {
        throw new Error(t("reports.loadError"));
      }

      if (reportMode === "individual") {
        if (data.report) {
          setReport(data.report);
        } else {
          toast({ title: t("reports.noData"), variant: "destructive" });
        }
      } else {
        if (data.classReport) {
          setClassReport(data.classReport);
        } else {
          toast({ title: t("reports.noData"), variant: "destructive" });
        }
      }
    } catch (err: any) {
      toast({
        title: err.message || t("reports.loadError"),
        variant: "destructive",
      });
    } finally {
      setReportLoading(false);
    }
  };

  // ── Collect report CSS ──
  const getReportCSS = () => {
    // Collect all <style> tags from the document to capture report-specific CSS
    const styleSheets = Array.from(document.styleSheets);
    let css = '';
    styleSheets.forEach(sheet => {
      try {
        const rules = Array.from(sheet.cssRules || []);
        rules.forEach(rule => {
          const text = rule.cssText;
          // Include report-related and base CSS rules
          if (
            text.includes('report-card') ||
            text.includes('report-') ||
            text.includes('a4-') ||
            text.includes('ornament-') ||
            text.includes('info-') ||
            text.includes('data-table') ||
            text.includes('section-header') ||
            text.includes('section-icon') ||
            text.includes('section-title') ||
            text.includes('percentage-badge') ||
            text.includes('grade-badge') ||
            text.includes('grade-dist') ||
            text.includes('text-present') ||
            text.includes('text-absent') ||
            text.includes('text-leave') ||
            text.includes('text-quality') ||
            text.includes('completed-surahs') ||
            text.includes('work-summary') ||
            text.includes('comments-list') ||
            text.includes('comment-') ||
            text.includes('signature-') ||
            text.includes('stamp-') ||
            text.includes('report-footer') ||
            text.includes('report-header') ||
            text.includes('report-madrasa') ||
            text.includes('report-title') ||
            text.includes('report-period') ||
            text.includes('report-table') ||
            text.includes('report-ornamental') ||
            text.includes('report-watermark') ||
            text.includes('report-inner-card') ||
            text.includes('report-attendance') ||
            text.includes('report-school') ||
            text.includes('no-data') ||
            text.includes('individual-') ||
            text.includes('ratio-') ||
            text.includes('stat-') ||
            text.includes('--urdu-font') ||
            text.includes('@font-face')
          ) {
            css += text + '\n';
          }
        });
      } catch {
        // Cross-origin stylesheets will throw - skip them
      }
    });
    return css;
  };

  // ── Build complete report HTML for print/PDF ──
  const buildReportHTML = () => {
    const reportEl = document.getElementById("report-printable");
    if (!reportEl) return null;

    // Get the inline <style> tag from this component (contains all report CSS with hex colors)
    const reportStyleTag = Array.from(document.querySelectorAll('style'))
      .find(s => (s.textContent || '').includes('report-card'));

    const reportCSS = reportStyleTag?.textContent || '';

    // Remove no-print elements from the clone
    const clonedEl = reportEl.cloneNode(true) as HTMLElement;
    const noPrintEls = clonedEl.querySelectorAll('.no-print');
    noPrintEls.forEach(el => el.remove());

    // Remove SVG icons (lucide-react) that won't render in iframe - replace with text fallback
    clonedEl.querySelectorAll('svg').forEach(svg => {
      const span = document.createElement('span');
      span.textContent = '';
      span.style.display = 'inline-block';
      span.style.width = '0';
      span.style.height = '0';
      svg.replaceWith(span);
    });

    const reportHTML = clonedEl.innerHTML;

    return `<!DOCTYPE html>
<html dir="${dir}" lang="${isUrdu ? 'ur' : 'en'}">
<head>
  <meta charset="utf-8" />
  <title>${report?.student?.name || classReport?.className || 'Report'} - ${t('reports.performanceReport')}</title>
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
    /* ── Report Card Base ── */
    .report-card {
      background: #fff;
      border: 2px solid #1a3a2a;
      border-radius: 4px;
      padding: 0;
      overflow: hidden;
      font-family: 'Noto Naskh Arabic', serif;
      color: #1a1a1a;
      position: relative;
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
    .report-madrasa-detail { font-size: 11px; color: #555; margin: 1px 0; }
    .report-title-divider { display: flex; align-items: center; justify-content: center; gap: 10px; margin: 10px 0 6px; }
    .report-title-divider .divider-line { flex: 1; max-width: 100px; height: 1px; background: linear-gradient(to left, transparent, #1a4a30, transparent); }
    .report-title-divider .divider-icon { color: #1a4a30; font-size: 10px; }
    .report-title { font-size: 18px; font-weight: 800; color: #1a4a30; margin: 0 0 2px; }
    .report-period { font-size: 11px; color: #666; margin: 0; }
    .report-table { width: 100%; border-collapse: collapse; font-size: 12px; }
    .report-table th, .report-table td { padding: 6px 10px; text-align: center; vertical-align: middle; border: 1px solid #d4d4d4; }
    .info-table { margin: 12px 20px; width: calc(100% - 40px); }
    .info-table .info-label { background: #f0f4f1; font-weight: 700; color: #0d2818; width: 22%; text-align: right; padding-right: 12px; font-size: 12px; }
    .info-table .info-value { text-align: right; padding-right: 12px; font-size: 13px; }
    .info-table .info-value.bold { font-weight: 700; }
    .data-table { margin: 0 20px; width: calc(100% - 40px); }
    .data-table thead th { background: #1a4a30; color: #fff; font-weight: 700; font-size: 11px; padding: 7px 8px; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .data-table tbody td { font-size: 12px; padding: 5px 8px; }
    .data-table tbody tr:nth-child(even) { background: #f8faf9; }
    .data-table .detail-label { font-weight: 700; color: #1a4a30; background: #f0f4f1; text-align: right; padding-right: 10px; }
    .data-table tbody .highlight-col { background: #f0f4f1; }
    .data-table .bold { font-weight: 700; }
    .report-section { padding: 8px 0; }
    .section-header { display: flex; align-items: center; gap: 6px; padding: 6px 20px; background: linear-gradient(to left, #f0f4f1, #e8ede9); border-top: 1px solid #c8d4cc; border-bottom: 1px solid #c8d4cc; margin-bottom: 6px; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .section-icon { color: #1a4a30; font-size: 8px; }
    .section-title { font-size: 13px; font-weight: 800; color: #0d2818; }
    .percentage-badge { display: inline-block; padding: 2px 10px; border-radius: 10px; font-weight: 800; font-size: 13px; }
    .percentage-badge.good { background: #dcfce7; color: #15803d; }
    .percentage-badge.average { background: #fef9c3; color: #a16207; }
    .percentage-badge.poor { background: #fee2e2; color: #b91c1c; }
    .grade-badge { display: inline-block; padding: 2px 8px; border-radius: 6px; font-weight: 700; font-size: 11px; }
    .grade-badge.grade-good { background: #dcfce7; color: #15803d; }
    .grade-badge.grade-average { background: #fef9c3; color: #a16207; }
    .grade-badge.grade-poor { background: #fee2e2; color: #b91c1c; }
    .text-present { color: #15803d; font-weight: 700; }
    .text-absent { color: #b91c1c; font-weight: 700; }
    .text-leave { color: #a16207; font-weight: 700; }
    .text-quality-aala { color: #15803d; font-weight: 700; }
    .text-quality-behtar { color: #a16207; font-weight: 700; }
    .text-quality-kamzor { color: #b91c1c; font-weight: 700; }
    .completed-surahs { display: block; font-size: 10px; color: #15803d; font-weight: 600; margin-top: 1px; }
    .work-summary-row { display: flex; align-items: center; justify-content: space-between; padding: 6px 20px; margin: 4px 0; background: #f0f4f1; border-radius: 4px; font-size: 12px; }
    .work-summary-label { font-weight: 700; color: #0d2818; }
    .work-summary-value { font-weight: 800; color: #1a4a30; font-size: 14px; }
    .comments-list { padding: 4px 20px; }
    .comment-item { display: flex; align-items: flex-start; gap: 6px; padding: 3px 0; font-size: 12px; border-bottom: 1px dotted #ddd; }
    .comment-item:last-child { border-bottom: none; }
    .comment-date { color: #888; font-size: 10px; white-space: nowrap; }
    .comment-label { font-weight: 700; color: #0d2818; white-space: nowrap; }
    .comment-text { color: #333; }
    .report-footer { padding: 20px 24px 12px; margin-top: 12px; border-top: 1px solid #d4d4d4; }
    .signature-area { display: flex; align-items: flex-end; justify-content: space-between; gap: 20px; }
    .signature-block { text-align: center; flex: 1; }
    .signature-line { width: 100%; height: 1px; background: #1a1a1a; margin-bottom: 4px; }
    .signature-dotted-line { border-bottom: 1.5px dotted #888; min-width: 140px; margin-bottom: 4px; }
    .signature-label { font-size: 10px; color: #555; font-weight: 600; }
    .stamp-area { display: flex; align-items: flex-end; justify-content: center; flex: 0.8; }
    .stamp-box { width: 80px; height: 80px; border: 2px dashed #c4a962; border-radius: 50%; display: flex; align-items: center; justify-content: center; margin-bottom: 4px; }
    .stamp-text { font-size: 11px; color: #c4a962; font-weight: 700; }
    .report-footer-note { text-align: center; margin-top: 12px; font-size: 11px; color: #1a4a30; font-weight: 600; }
    .exam-table td:nth-child(3), .exam-table td:nth-child(4) { font-variant-numeric: tabular-nums; }
    .no-data-msg { text-align: center; padding: 12px 20px; color: #888; font-size: 12px; font-style: italic; }
    .no-data-banner { text-align: center; padding: 24px 20px; margin: 8px 20px; background: #fef9c3; border-radius: 10px; border: 1.5px dashed #d4a853; }
    .no-data-banner-icon { font-size: 28px; margin-bottom: 8px; }
    .no-data-banner-title { font-size: 14px; font-weight: 700; color: #92400e; margin: 0; }
    .no-data-banner-desc { font-size: 11px; color: #a16207; margin: 4px 0 0; }
    .individual-ratios-grid { display: flex; flex-direction: column; gap: 8px; padding: 0 20px; }
    .ratio-item { display: flex; align-items: center; gap: 10px; padding: 8px 12px; border-radius: 8px; background: #f8faf9; }
    .ratio-icon-wrap { flex-shrink: 0; width: 32px; height: 32px; border-radius: 8px; display: flex; align-items: center; justify-content: center; background: #f0f0f0; }
    .ratio-text { flex: 1; display: flex; flex-direction: column; min-width: 0; }
    .ratio-label { font-size: 10px; color: #888; }
    .ratio-value { font-size: 16px; font-weight: 800; }
    .ratio-bar-wrap { width: 100px; height: 8px; background: #e5e5e5; border-radius: 4px; overflow: hidden; flex-shrink: 0; }
    .ratio-bar { height: 100%; border-radius: 4px; }
    .ratio-bar.ratio-good { background: linear-gradient(90deg, #34d399, #10b981); }
    .ratio-bar.ratio-average { background: linear-gradient(90deg, #fbbf24, #f59e0b); }
    .ratio-bar.ratio-poor { background: linear-gradient(90deg, #f87171, #ef4444); }
    .ratio-pct-label { font-size: 10px; font-weight: 800; min-width: 36px; text-align: center; flex-shrink: 0; }
    .ratio-emerald { background: #f0fdf4; }
    .ratio-blue { background: #f0f7ff; }
    .ratio-purple { background: #faf5ff; }
    .individual-stats-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; padding: 0 20px; }
    .stat-box { text-align: center; padding: 12px; border-radius: 8px; }
    .stat-teal { background: #f0fdfa; }
    .stat-orange { background: #fff7ed; }
    .stat-icon-wrap { width: 36px; height: 36px; border-radius: 10px; display: flex; align-items: center; justify-content: center; margin: 0 auto 6px; background: #f0f0f0; }
    .stat-value { font-size: 24px; font-weight: 800; line-height: 1; }
    .stat-label { font-size: 10px; color: #888; margin-top: 2px; }
    .report-inner-card { border-radius: 0.5rem; border: 1px solid #e0e0e0; overflow: hidden; }
    .report-attendance-bar { height: 6px; border-radius: 3px; overflow: hidden; background: #e5e7eb; }
    .report-attendance-bar-fill { height: 100%; border-radius: 3px; }
    .report-attendance-bar-fill.high { background: linear-gradient(90deg, #34d399, #10b981); }
    .report-attendance-bar-fill.medium { background: linear-gradient(90deg, #fbbf24, #f59e0b); }
    .report-attendance-bar-fill.low { background: linear-gradient(90deg, #f87171, #ef4444); }
    .report-school-badge { display: inline-flex; align-items: center; justify-content: center; width: 32px; height: 32px; border-radius: 8px; background: #e8f5e9; margin-left: 8px; margin-right: 8px; }
    .report-header-gradient { background: linear-gradient(to bottom, #f8faf9, #ffffff); }
    .class-report-header-gradient { background: linear-gradient(to bottom, #f0f4f8, #ffffff); }
    .report-watermark { display: none !important; }
    .report-title-divider .divider-line { background: linear-gradient(to left, transparent, #1a4a30, transparent); }
    .report-title-divider .divider-icon { color: #1a4a30; }
    .grade-dist-bar { height: 8px; border-radius: 4px; }
    .grade-dist-bar-a-plus { background: linear-gradient(90deg, #34d399, #10b981); }
    .grade-dist-bar-a { background: linear-gradient(90deg, #60a5fa, #3b82f6); }
    .grade-dist-bar-b { background: linear-gradient(90deg, #a78bfa, #8b5cf6); }
    .grade-dist-bar-c { background: linear-gradient(90deg, #fbbf24, #f59e0b); }
    .grade-dist-bar-d { background: linear-gradient(90deg, #fb923c, #f97316); }
    .grade-dist-bar-f { background: linear-gradient(90deg, #f87171, #ef4444); }
    /* RTL support */
    [dir="rtl"] table { text-align: right; }
    [dir="rtl"] th { text-align: right; }
    [dir="rtl"] td[dir="ltr"], [dir="rtl"] th[dir="ltr"] { text-align: left; }
  </style>
</head>
<body>
  ${reportHTML}
</body>
</html>`;
  };

  // ── Print ──
  const handlePrint = () => {
    const htmlContent = buildReportHTML();
    if (!htmlContent) {
      toast({ title: t("reports.loadError"), variant: "destructive" });
      return;
    }

    // Create a hidden iframe for printing
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);

    const iframeDoc = iframe.contentDocument || iframe.contentWindow?.document;
    if (!iframeDoc) {
      document.body.removeChild(iframe);
      toast({ title: t("reports.loadError"), variant: "destructive" });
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
          console.error('Print error:', e);
        }
        // Remove iframe after a short delay
        setTimeout(() => {
          try { document.body.removeChild(iframe); } catch {}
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
        try { document.body.removeChild(iframe); } catch {}
      }, 1000);
    }, 2000);
  };


  // ── WhatsApp share ──
  const handleWhatsApp = () => {
    if (reportMode === "individual" && report) {
      const phone = students.find(s => s.id === selectedStudentId)?.fatherWhatsapp;
      if (!phone) {
        toast({ title: t("reports.loadError"), variant: "destructive" });
        return;
      }
      const cleanPhone = phone.replace(/[^0-9]/g, "");
      const periodLabel = reportType === "weekly" ? t("reports.weekly") : reportType === "yearly" ? t("reports.yearly") : t("reports.monthly");
      const message = encodeURIComponent(
        `{t("reports.madrasa")}\n\n` +
        `${report.student.madrasa?.name || t("reports.madrasa")}\n` +
        `${periodLabel} {t("reports.performanceReport")}\n\n` +
        `{t("reports.studentName")}: ${report.student.name}\n` +
        `{t("reports.fatherName")}: ${report.student.fatherName}\n` +
        `{t("reports.className")}: ${report.student.currentClass?.name || "—"}\n` +
        `{t("reports.rollNumber")}: ${report.student.rollNumber}\n\n` +
        `━━━ {t("reports.attendance")} ━━━\n` +
        `{t("reports.attendancePercent")}: ${report.attendance.percentage}%\n` +
        `{t("reports.present")}: ${report.attendance.present} | {t("reports.absent")}: ${report.attendance.absent} | {t("reports.leave")}: ${report.attendance.leave}\n\n` +
        `━━━ {t("reports.academicPerformance")} ━━━\n` +
        `{t("reports.sabaq")}: ${report.sabaq.totalEntries} {t("reports.days")}${isUrdu ? "، " : ", "}${report.sabaq.totalAyahs} {t("reports.ayahs")}\n` +
        `{t("reports.sabqi")}: ${report.sabqi.totalDelivered} {t("reports.days")}\n` +
        `{t("reports.manzil")}: ${report.manzil.totalParas} {t("reports.paras")}\n` +
        `{t("reports.workCompleteDaysLabel")}: ${report.completeWorkDays}\n\n` +
        `{t("reports.footerPrayer")}`
      );
      window.open(`https://wa.me/${cleanPhone}?text=${message}`, "_blank");
    } else if (reportMode === "class" && classReport) {
      const periodLabel = reportType === "weekly" ? t("reports.weekly") : reportType === "yearly" ? t("reports.yearly") : t("reports.monthly");
      const message = encodeURIComponent(
        `{t("reports.madrasa")}\n\n` +
        `${classReport.madrasa?.name || t("reports.madrasa")}\n` +
        `${periodLabel} {t("reports.classReport")}\n\n` +
        `{t("reports.className")}: ${classReport.className}\n` +
        `{t("reports.teacher")}: ${classReport.teacherNames.join(isUrdu ? "، " : ", ")}\n` +
        `{t("reports.students")}: ${classReport.studentCount}\n\n` +
        `━━━ {t("reports.attendance")} ━━━\n` +
        `{t("reports.attendancePercent")}: ${classReport.attendance.percentage}%\n` +
        `{t("reports.workCompletePercent")}: ${classReport.workCompletion.percentage}%\n\n` +
        `{t("reports.footerPrayer")}`
      );
      window.open(`https://wa.me/?text=${message}`, "_blank");
    }
  };

  // ── Loading ──
  if (loading) return <ReportsSkeleton />;

  // ── Determine if generate button should be disabled ──
  const canGenerate = reportMode === "individual"
    ? !!selectedStudentId && selectedStudentId !== "__none" && !!selectedClassId
    : !!selectedClassId;

  // ── Step validation helpers ──
  const isStep1Complete = !!selectedClassId;
  const isStep2Complete = !!selectedStudentId && selectedStudentId !== "__none";
  const isStep3Complete = !!reportType;
  const isAllStepsComplete = isStep1Complete && isStep2Complete && isStep3Complete;

  // ── Reset individual flow ──
  const resetIndividualFlow = () => {
    setReport(null);
    setCurrentStep(1);
  };

  return (
    <>
      {/* ── Professional Report CSS ── */}
      <style>{`
        /* ── Report Card Base ── */
        .report-card {
          background: #fff;
          border: 2px solid #1a3a2a;
          border-radius: 4px;
          padding: 0;
          overflow: hidden;
          font-family: var(--urdu-font-family);
          color: #1a1a1a;
          position: relative;
        }

        /* ── Ornamental Borders ── */
        .report-ornamental-top, .report-ornamental-bottom {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 12px;
          padding: 6px 20px;
          background: linear-gradient(to left, #0d2818, #1a4a30, #0d2818);
        }
        .report-ornamental-top { margin-bottom: 0; }
        .report-ornamental-bottom { margin-top: 0; }
        .ornament-line {
          flex: 1;
          height: 1px;
          background: linear-gradient(to left, transparent, #c4a962, transparent);
        }
        .ornament-diamond {
          color: #c4a962;
          font-size: 12px;
          text-shadow: 0 0 6px rgba(196, 169, 98, 0.5);
        }

        /* ── Header ── */
        .report-header {
          text-align: center;
          padding: 20px 24px 12px;
          background: linear-gradient(to bottom, #f8faf9, #ffffff);
        }
        .report-madrasa-name {
          font-size: 22px;
          font-weight: 900;
          color: #0d2818;
          margin: 0 0 2px;
          letter-spacing: 0.5px;
        }
        .report-madrasa-detail {
          font-size: 11px;
          color: #555;
          margin: 1px 0;
        }
        .report-title-divider {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 10px;
          margin: 10px 0 6px;
        }
        .report-title-divider .divider-line {
          flex: 1;
          max-width: 100px;
          height: 1px;
          background: linear-gradient(to left, transparent, #1a4a30, transparent);
        }
        .report-title-divider .divider-icon {
          color: #1a4a30;
          font-size: 10px;
        }
        .report-title {
          font-size: 18px;
          font-weight: 800;
          color: #1a4a30;
          margin: 0 0 2px;
        }
        .report-period {
          font-size: 11px;
          color: #666;
          margin: 0;
        }

        /* ── Tables ── */
        .report-table {
          width: 100%;
          border-collapse: collapse;
          font-size: 12px;
        }
        .report-table th,
        .report-table td {
          padding: 6px 10px;
          text-align: center;
          vertical-align: middle;
          border: 1px solid #d4d4d4;
        }

        /* Info Table */
        .info-table {
          margin: 12px 20px;
          width: calc(100% - 40px);
        }
        .info-table .info-label {
          background: #f0f4f1;
          font-weight: 700;
          color: #0d2818;
          width: 22%;
          text-align: right;
          padding-right: 12px;
          font-size: 12px;
        }
        .info-table .info-value {
          text-align: right;
          padding-right: 12px;
          font-size: 13px;
        }
        .info-table .info-value.bold {
          font-weight: 700;
        }

        /* Data Table */
        .data-table {
          margin: 0 20px;
          width: calc(100% - 40px);
        }
        .data-table thead th {
          background: #1a4a30;
          color: #fff;
          font-weight: 700;
          font-size: 11px;
          padding: 7px 8px;
        }
        .data-table tbody td {
          font-size: 12px;
          padding: 5px 8px;
        }
        .data-table tbody tr:nth-child(even) {
          background: #f8faf9;
        }
        .data-table .detail-label {
          font-weight: 700;
          color: #1a4a30;
          background: #f0f4f1;
          text-align: right;
          padding-right: 10px;
        }
        .data-table tbody .highlight-col {
          background: #f0f4f1;
        }
        .data-table .bold {
          font-weight: 700;
        }

        /* ── Section ── */
        .report-section {
          padding: 8px 0;
        }
        .section-header {
          display: flex;
          align-items: center;
          gap: 6px;
          padding: 6px 20px;
          background: linear-gradient(to left, #f0f4f1, #e8ede9);
          border-top: 1px solid #c8d4cc;
          border-bottom: 1px solid #c8d4cc;
          margin-bottom: 6px;
        }
        .section-icon {
          color: #1a4a30;
          font-size: 8px;
        }
        .section-title {
          font-size: 13px;
          font-weight: 800;
          color: #0d2818;
        }

        /* ── Percentage Badge ── */
        .percentage-badge {
          display: inline-block;
          padding: 2px 10px;
          border-radius: 10px;
          font-weight: 800;
          font-size: 13px;
        }
        .percentage-badge.good {
          background: #dcfce7;
          color: #15803d;
        }
        .percentage-badge.average {
          background: #fef9c3;
          color: #a16207;
        }
        .percentage-badge.poor {
          background: #fee2e2;
          color: #b91c1c;
        }

        /* ── Grade Badge ── */
        .grade-badge {
          display: inline-block;
          padding: 2px 8px;
          border-radius: 6px;
          font-weight: 700;
          font-size: 11px;
        }
        .grade-badge.grade-good {
          background: #dcfce7;
          color: #15803d;
        }
        .grade-badge.grade-average {
          background: #fef9c3;
          color: #a16207;
        }
        .grade-badge.grade-poor {
          background: #fee2e2;
          color: #b91c1c;
        }

        /* ── Quality Colors ── */
        .text-present { color: #15803d; font-weight: 700; }
        .text-absent { color: #b91c1c; font-weight: 700; }
        .text-leave { color: #a16207; font-weight: 700; }
        .text-quality-aala { color: #15803d; font-weight: 700; }
        .text-quality-behtar { color: #a16207; font-weight: 700; }
        .text-quality-kamzor { color: #b91c1c; font-weight: 700; }

        /* ── Completed Surahs ── */
        .completed-surahs {
          display: block;
          font-size: 10px;
          color: #15803d;
          font-weight: 600;
          margin-top: 1px;
        }

        /* ── Work Summary ── */
        .work-summary-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 6px 20px;
          margin: 4px 0;
          background: #f0f4f1;
          border-radius: 4px;
          font-size: 12px;
        }
        .work-summary-label {
          font-weight: 700;
          color: #0d2818;
        }
        .work-summary-value {
          font-weight: 800;
          color: #1a4a30;
          font-size: 14px;
        }

        /* ── Comments ── */
        .comments-list {
          padding: 4px 20px;
        }
        .comment-item {
          display: flex;
          align-items: flex-start;
          gap: 6px;
          padding: 3px 0;
          font-size: 12px;
          border-bottom: 1px dotted #ddd;
        }
        .comment-item:last-child { border-bottom: none; }
        .comment-date {
          color: #888;
          font-size: 10px;
          white-space: nowrap;
        }
        .comment-label {
          font-weight: 700;
          color: #0d2818;
          white-space: nowrap;
        }
        .comment-text {
          color: #333;
        }

        /* ── Footer: Signature & Stamp ── */
        .report-footer {
          padding: 20px 24px 12px;
          margin-top: 12px;
          border-top: 1px solid #d4d4d4;
        }
        .signature-area {
          display: flex;
          align-items: flex-end;
          justify-content: space-between;
          gap: 20px;
        }
        .signature-block {
          text-align: center;
          flex: 1;
        }
        .signature-line {
          width: 100%;
          height: 1px;
          background: #1a1a1a;
          margin-bottom: 4px;
        }
        .signature-label {
          font-size: 10px;
          color: #555;
          font-weight: 600;
        }
        .stamp-area {
          display: flex;
          align-items: flex-end;
          justify-content: center;
          flex: 0.8;
        }
        .stamp-box {
          width: 80px;
          height: 80px;
          border: 2px dashed #c4a962;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          margin-bottom: 4px;
        }
        .stamp-text {
          font-size: 11px;
          color: #c4a962;
          font-weight: 700;
        }
        .report-footer-note {
          text-align: center;
          margin-top: 12px;
          font-size: 11px;
          color: #1a4a30;
          font-weight: 600;
        }

        /* ── Exam table ── */
        .exam-table td:nth-child(3),
        .exam-table td:nth-child(4) {
          font-variant-numeric: tabular-nums;
        }

        /* ── No Data Message ── */
        .no-data-msg {
          text-align: center;
          padding: 12px 20px;
          color: #888;
          font-size: 12px;
          font-style: italic;
        }

        /* ── No Data Banner (Individual Report) ── */
        .no-data-banner {
          text-align: center;
          padding: 24px 20px;
          margin: 8px 20px;
          background: linear-gradient(135deg, #fef9c3 0%, #fef3c7 100%);
          border-radius: 10px;
          border: 1.5px dashed #d4a853;
        }
        .no-data-banner-icon {
          font-size: 28px;
          margin-bottom: 8px;
        }
        .no-data-banner-title {
          font-size: 14px;
          font-weight: 700;
          color: #92400e;
          margin: 0;
        }
        .no-data-banner-desc {
          font-size: 11px;
          color: #a16207;
          margin: 4px 0 0;
        }
        .dark .no-data-banner {
          background: linear-gradient(135deg, #2a2505 0%, #1a1a05 100%);
          border-color: #8a7530;
        }
        .dark .no-data-banner-title { color: #c4a962; }
        .dark .no-data-banner-desc { color: #8a7530; }

        /* ── Individual Report Card Styles ── */
        .individual-ratios-grid {
          display: flex;
          flex-direction: column;
          gap: 8px;
          padding: 0 20px;
        }
        .ratio-item {
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 8px 12px;
          border-radius: 8px;
          background: #f8faf9;
        }
        .ratio-icon-wrap {
          flex-shrink: 0;
          width: 32px;
          height: 32px;
          border-radius: 8px;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .ratio-text {
          flex: 1;
          display: flex;
          flex-direction: column;
          min-width: 0;
        }
        .ratio-label {
          font-size: 10px;
          color: #888;
        }
        .ratio-value {
          font-size: 16px;
          font-weight: 800;
        }
        .ratio-bar-wrap {
          width: 100px;
          height: 8px;
          background: #e5e5e5;
          border-radius: 4px;
          overflow: hidden;
          flex-shrink: 0;
          position: relative;
        }
        .ratio-bar {
          height: 100%;
          border-radius: 4px;
          transition: width 0.8s cubic-bezier(0.4, 0, 0.2, 1);
          position: relative;
        }
        .ratio-bar.ratio-good {
          background: linear-gradient(90deg, #34d399, #10b981, #059669);
          background-size: 200% 100%;
          animation: ratioShimmer 2s ease infinite;
        }
        .ratio-bar.ratio-average {
          background: linear-gradient(90deg, #fbbf24, #f59e0b, #d97706);
          background-size: 200% 100%;
          animation: ratioShimmer 2s ease infinite;
        }
        .ratio-bar.ratio-poor {
          background: linear-gradient(90deg, #f87171, #ef4444, #dc2626);
          background-size: 200% 100%;
          animation: ratioShimmer 2s ease infinite;
        }
        @keyframes ratioShimmer {
          0% { background-position: 100% 0; }
          50% { background-position: 0% 0; }
          100% { background-position: 100% 0; }
        }
        .ratio-pct-label {
          font-size: 10px;
          font-weight: 800;
          min-width: 36px;
          text-align: center;
          flex-shrink: 0;
        }
        .ratio-emerald { background: #f0fdf4; }
        .ratio-blue { background: #f0f7ff; }
        .ratio-purple { background: #faf5ff; }

        .individual-stats-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 8px;
          padding: 0 20px;
        }
        .stat-box {
          text-align: center;
          padding: 12px;
          border-radius: 8px;
        }
        .stat-teal { background: #f0fdfa; }
        .stat-orange { background: #fff7ed; }
        .stat-icon-wrap {
          width: 36px;
          height: 36px;
          border-radius: 10px;
          display: flex;
          align-items: center;
          justify-content: center;
          margin: 0 auto 6px;
        }
        .stat-value {
          font-size: 24px;
          font-weight: 800;
          line-height: 1;
        }
        .stat-label {
          font-size: 10px;
          color: #888;
          margin-top: 2px;
        }

        /* ── Print Styles (fallback — main print uses new window) ── */
        @media print {
          @page {
            size: A4 portrait;
            margin: 10mm;
          }
          body * { visibility: hidden; }
          #report-printable,
          #report-printable * { visibility: visible; }
          #report-printable {
            position: absolute;
            left: 0;
            top: 0;
            width: 190mm;
            padding: 0;
          }
          .no-print { display: none !important; }
          .print-only { display: block !important; }
          .report-card {
            border: 2px solid #1a3a2a !important;
            box-shadow: none !important;
            page-break-inside: avoid;
            width: 190mm !important;
            background: white !important;
            color: #1a1a1a !important;
          }
          .individual-report-card,
          .class-report-card {
            page-break-inside: avoid;
          }
          .report-header-gradient,
          .class-report-header-gradient {
            background: linear-gradient(to bottom, #f8faf9, #ffffff) !important;
          }
          .data-table thead th {
            background: #1a4a30 !important;
            color: #fff !important;
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }
          .section-header {
            background: linear-gradient(to left, #f0f4f1, #e8ede9) !important;
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }
          .report-ornamental-top,
          .report-ornamental-bottom {
            background: linear-gradient(to left, #0d2818, #1a4a30, #0d2818) !important;
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }
          .percentage-badge, .grade-badge {
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }
        }

        /* ── Dark mode adjustments ── */}
        .dark .report-card {
          background: #1a1a1a;
          border-color: #2d4a3a;
          color: #e0e0e0;
        }
        .dark .report-header {
          background: linear-gradient(to bottom, #1a2a20, #1a1a1a);
        }
        .dark .report-madrasa-name { color: #a0c4b0; }
        .dark .report-madrasa-detail { color: #888; }
        .dark .report-title { color: #7ab898; }
        .dark .report-period { color: #888; }
        .dark .info-table .info-label { background: #222; color: #a0c4b0; }
        .dark .info-table .info-value { color: #ddd; }
        .dark .data-table thead th { background: #1a3a2a; color: #c0d8cc; }
        .dark .data-table tbody td { border-color: #333; color: #ddd; }
        .dark .data-table tbody tr:nth-child(even) { background: #1e1e1e; }
        .dark .data-table .detail-label { background: #222; color: #7ab898; }
        .dark .section-header { background: linear-gradient(to left, #1e2a22, #1a2520); border-color: #333; }
        .dark .section-title { color: #a0c4b0; }
        .dark .work-summary-row { background: #222; }
        .dark .report-footer { border-top-color: #333; }
        .dark .signature-line { background: #888; }
        .dark .stamp-box { border-color: #8a7530; }
        .dark .stamp-text { color: #8a7530; }
        .dark .comment-text { color: #ccc; }
        .dark .completed-surahs { color: #7ab898; }
        .dark .percentage-badge.good { background: #0a2a15; color: #7ab898; }
        .dark .percentage-badge.average { background: #2a2505; color: #c4a962; }
        .dark .percentage-badge.poor { background: #2a0a0a; color: #e87070; }
        .dark .grade-badge.grade-good { background: #0a2a15; color: #7ab898; }
        .dark .grade-badge.grade-average { background: #2a2505; color: #c4a962; }
        .dark .grade-badge.grade-poor { background: #2a0a0a; color: #e87070; }
        .dark .text-present { color: #7ab898; }
        .dark .text-absent { color: #e87070; }
        .dark .text-leave { color: #c4a962; }
        .dark .text-quality-aala { color: #7ab898; }
        .dark .text-quality-behtar { color: #c4a962; }
        .dark .text-quality-kamzor { color: #e87070; }
        .dark .report-footer-note { color: #7ab898; }
        .dark .ornament-line { background: linear-gradient(to left, transparent, #8a7530, transparent); }
        .dark .ornament-diamond { color: #8a7530; }
        .dark .report-ornamental-top, .dark .report-ornamental-bottom {
          background: linear-gradient(to left, #0a1a10, #1a3a20, #0a1a10);
        }
        .dark .comment-date { color: #777; }
        .dark .comment-item { border-bottom-color: #333; }
        .dark .no-data-msg { color: #777; }
        .dark .ratio-item { background: #222; }
        .dark .ratio-bar-wrap { background: #333; }
        .dark .ratio-bar.ratio-good { background: linear-gradient(90deg, #34d399, #10b981, #059669); background-size: 200% 100%; }
        .dark .ratio-bar.ratio-average { background: linear-gradient(90deg, #fbbf24, #f59e0b, #d97706); background-size: 200% 100%; }
        .dark .ratio-bar.ratio-poor { background: linear-gradient(90deg, #f87171, #ef4444, #dc2626); background-size: 200% 100%; }
        .dark .ratio-emerald { background: #0a1a10; }
        .dark .ratio-blue { background: #0a1020; }
        .dark .ratio-purple { background: #150a20; }
        .dark .stat-teal { background: #0a1a15; }
        .dark .stat-orange { background: #1a150a; }
      `}</style>

      <div className="space-y-6 max-w-4xl" dir={dir}>
        {/* ── Title ── */}
        <div className="flex items-center justify-between no-print">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10">
              <FileText className="h-5 w-5 text-primary" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-primary" style={isUrdu ? urdu : undefined}>
                {t("reports.title")}
              </h1>
              <p className="text-xs text-muted-foreground mt-0.5" style={isUrdu ? urdu : undefined}>
                {t("reports.title")}
              </p>
            </div>
          </div>
          {isPremium && (
            <Badge className="bg-amber-100 text-amber-700 border-amber-300 dark:bg-amber-900/30 dark:text-amber-400 dark:border-amber-700" style={isUrdu ? urdu : undefined}>
              {t("reports.noData")}
            </Badge>
          )}
        </div>

        {/* ── Report Mode Selector ── */}
        <Card className="rounded-2xl border-0 shadow-sm no-print bg-gradient-to-br from-emerald-50/60 via-card to-emerald-50/30 dark:from-emerald-900/10 dark:via-card dark:to-emerald-900/5">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <Label style={isUrdu ? urdu : undefined} className="shrink-0">{t("reports.selectPeriod")}</Label>
              <div className="flex gap-2">
                <Button
                  variant={reportMode === "individual" ? "default" : "outline"}
                  size="sm"
                  className={`rounded-xl gap-1.5 ${reportMode === "individual" ? "bg-emerald-600 hover:bg-emerald-700 text-white" : ""}`}
                  style={isUrdu ? urdu : undefined}
                  onClick={() => { setReportMode("individual"); setReport(null); setClassReport(null); }}
                >
                  <GraduationCap className="h-4 w-4" />
                  {t("reports.individualReport")}
                </Button>
                <Button
                  variant={reportMode === "class" ? "default" : "outline"}
                  size="sm"
                  className={`rounded-xl gap-1.5 ${reportMode === "class" ? "bg-emerald-600 hover:bg-emerald-700 text-white" : ""}`}
                  style={isUrdu ? urdu : undefined}
                  onClick={() => { setReportMode("class"); setReport(null); setClassReport(null); }}
                >
                  <Users className="h-4 w-4" />
                  {t("reports.classReport")}
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* ── Individual Mode: Step-by-Step Wizard ── */}
        {reportMode === "individual" && !report && (
          <Card className="rounded-2xl border-0 shadow-sm no-print bg-gradient-to-br from-emerald-50/40 via-card to-emerald-50/20 dark:from-emerald-900/10 dark:via-card dark:to-emerald-900/5">
            <CardContent className="p-5 space-y-6">
              {/* Step 1: Select Class */}
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <Badge className="h-7 w-7 rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400 flex items-center justify-center text-sm font-bold p-0">1</Badge>
                  <Users className="h-4 w-4 text-emerald-500 dark:text-emerald-400" />
                  <Label className="text-sm font-bold" style={isUrdu ? urdu : undefined}>{t("reports.selectClass")}</Label>
                  {isStep1Complete && <Check className="h-4 w-4 text-emerald-500 dark:text-emerald-400" />}
                </div>
                <Select
                  value={selectedClassId}
                  onValueChange={(val) => {
                    setSelectedClassId(val === "__all" ? "" : val);
                    setSelectedStudentId("");
                    setReport(null);
                  }}
                >
                  <SelectTrigger className="w-full" style={isUrdu ? urdu : undefined}>
                    <SelectValue placeholder={t("reports.selectClass")} />
                  </SelectTrigger>
                  <SelectContent>
                    {classes.map((c) => (
                      <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Step 2: Select Student (only after class selected) */}
              {isStep1Complete && (
                <div className="space-y-3">
                  <div className="flex items-center gap-3">
                    <Badge className="h-7 w-7 rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400 flex items-center justify-center text-sm font-bold p-0">2</Badge>
                    <GraduationCap className="h-4 w-4 text-emerald-500 dark:text-emerald-400" />
                    <Label className="text-sm font-bold" style={isUrdu ? urdu : undefined}>{t("reports.selectStudent")}</Label>
                    {isStep2Complete && <Check className="h-4 w-4 text-emerald-500 dark:text-emerald-400" />}
                  </div>
                  {/* Search */}
                  <div className="relative">
                    <Search className="absolute right-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      style={isUrdu ? urdu : undefined}
                      placeholder={`${t("reports.studentName")} ${t("reports.fromDate")} ${t("reports.selectStudent")}`}
                      className="pr-9"
                    />
                  </div>
                  <Select value={selectedStudentId} onValueChange={setSelectedStudentId}>
                    <SelectTrigger className="w-full" style={isUrdu ? urdu : undefined}>
                      <SelectValue placeholder={t("reports.selectStudent")} />
                    </SelectTrigger>
                    <SelectContent>
                      {filteredStudents.length === 0 ? (
                        <SelectItem value="__none" disabled>{t("reports.noData")}</SelectItem>
                      ) : (
                        filteredStudents.map((s) => (
                          <SelectItem key={s.id} value={s.id}>
                            {s.name} - {s.fatherName}
                          </SelectItem>
                        ))
                      )}
                    </SelectContent>
                  </Select>
                </div>
              )}

              {/* Step 3: Select Period (only after student selected) */}
              {isStep2Complete && (
                <div className="space-y-3">
                  <div className="flex items-center gap-3">
                    <Badge className="h-7 w-7 rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400 flex items-center justify-center text-sm font-bold p-0">3</Badge>
                    <CalendarDays className="h-4 w-4 text-emerald-500 dark:text-emerald-400" />
                    <Label className="text-sm font-bold" style={isUrdu ? urdu : undefined}>{t("reports.selectPeriod")}</Label>
                    {isStep3Complete && <Check className="h-4 w-4 text-emerald-500 dark:text-emerald-400" />}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {[
                      { key: "monthly" as const, label: t("reports.monthly"), icon: <CalendarDays className="h-4 w-4" />, desc: t("reports.monthly") },
                      { key: "yearly" as const, label: t("reports.yearly"), icon: <ClipboardCheck className="h-4 w-4" />, desc: t("reports.yearly") },
                    ].map((period) => (
                      <button
                        key={period.key}
                        onClick={() => {
                          setReportType(period.key);
                          const today = new Date();
                          const from = new Date();
                          if (period.key === "monthly") from.setDate(from.getDate() - 30);
                          else if (period.key === "yearly") from.setDate(from.getDate() - 365);
                          setFromDate(from.toISOString().split("T")[0]);
                          setToDate(today.toISOString().split("T")[0]);
                        }}
                        className={`flex flex-col items-center gap-1.5 p-4 rounded-xl border-2 transition-all duration-200 ${
                          reportType === period.key
                            ? "border-emerald-500 bg-emerald-50 dark:bg-emerald-900/20 shadow-md shadow-emerald-100 dark:shadow-emerald-900/20"
                            : "border-muted bg-card hover:border-emerald-300 hover:bg-emerald-50/50 dark:hover:bg-emerald-900/10"
                        }`}
                        style={isUrdu ? urdu : undefined}
                      >
                        <div className={`flex h-9 w-9 items-center justify-center rounded-lg ${
                          reportType === period.key
                            ? "bg-emerald-100 text-emerald-600 dark:bg-emerald-800/40 dark:text-emerald-400"
                            : "bg-muted/50 text-muted-foreground"
                        }`}>
                          {period.icon}
                        </div>
                        <span className={`text-sm font-bold ${reportType === period.key ? "text-emerald-700 dark:text-emerald-400" : "text-foreground"}`}>
                          {period.label}
                        </span>
                        <span className="text-[10px] text-muted-foreground">{period.desc}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Step 4: Generate */}
              {isStep2Complete && (
                <div className="space-y-3 pt-2 border-t border-dashed border-muted">
                  <div className="flex items-center gap-3">
                    <Badge className="h-7 w-7 rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400 flex items-center justify-center text-sm font-bold p-0">4</Badge>
                    <FileText className="h-4 w-4 text-emerald-500 dark:text-emerald-400" />
                    <Label className="text-sm font-bold" style={isUrdu ? urdu : undefined}>{t("reports.generateReport")}</Label>
                  </div>
                  <Button
                    onClick={handleGenerate}
                    disabled={reportLoading || !isAllStepsComplete}
                    className="w-full bg-gradient-to-l from-emerald-600 to-emerald-500 hover:from-emerald-700 hover:to-emerald-600 text-white rounded-2xl shadow-md shadow-emerald-200 dark:shadow-emerald-900/30 gap-2 h-11"
                    style={isUrdu ? urdu : undefined}
                  >
                    {reportLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileText className="h-4 w-4" />}
                    {t("reports.generateReport")}
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* ── Quick Stats Preview (Individual) ── */}
        {reportMode === "individual" && !report && isStep2Complete && (
          <Card className="rounded-2xl border-0 shadow-sm no-print">
            <CardContent className="p-4 space-y-4">
              <div className="flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-emerald-500 dark:text-emerald-400" />
                <h3 className="text-sm font-bold text-emerald-700 dark:text-emerald-400" style={isUrdu ? urdu : undefined}>
                  {t("reports.quickStats")}
                </h3>
                <span className="text-xs text-muted-foreground" style={isUrdu ? urdu : undefined}>
                  — {students.find(s => s.id === selectedStudentId)?.name}
                </span>
              </div>
              {/* Attendance bar */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-muted-foreground" style={isUrdu ? urdu : undefined}>{t("reports.attendanceRatio")}</span>
                  <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">—</span>
                </div>
                <div className="h-2.5 rounded-full bg-muted overflow-hidden">
                  <div className="h-full rounded-full bg-gradient-to-l from-emerald-400 to-emerald-600 dark:from-emerald-500 dark:to-emerald-700 animate-pulse" style={{ width: "0%" }} />
                </div>
              </div>
              {/* Work completion bar */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-muted-foreground" style={isUrdu ? urdu : undefined}>{t("reports.workCompletionRatio")}</span>
                  <span className="text-xs font-bold text-amber-600 dark:text-amber-400">—</span>
                </div>
                <div className="h-2.5 rounded-full bg-muted overflow-hidden">
                  <div className="h-full rounded-full bg-gradient-to-l from-amber-400 to-amber-600 dark:from-amber-500 dark:to-amber-700 animate-pulse" style={{ width: "0%" }} />
                </div>
              </div>
              {/* Quality breakdown mini-bars */}
              <div className="space-y-1.5">
                <span className="text-xs font-medium text-muted-foreground" style={isUrdu ? urdu : undefined}>{t("reports.qualityDistribution")}</span>
                <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
                  <div className="space-y-1">
                    <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400">{t("reports.aala")}</span>
                    <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                      <div className="h-full rounded-full bg-emerald-500 dark:bg-emerald-600 animate-pulse" style={{ width: "0%" }} />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <span className="text-[10px] font-bold text-amber-600 dark:text-amber-400">{t("reports.behtar")}</span>
                    <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                      <div className="h-full rounded-full bg-amber-500 dark:bg-amber-600 animate-pulse" style={{ width: "0%" }} />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <span className="text-[10px] font-bold text-red-600 dark:text-red-400">{t("reports.kamzor")}</span>
                    <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                      <div className="h-full rounded-full bg-red-500 dark:bg-red-600 animate-pulse" style={{ width: "0%" }} />
                    </div>
                  </div>
                </div>
              </div>
              <p className="text-[10px] text-center text-muted-foreground" style={isUrdu ? urdu : undefined}>
                {t("reports.noDataForPeriod")}
              </p>
            </CardContent>
          </Card>
        )}

        {/* ── Quick Stats Preview (Class) ── */}
        {reportMode === "class" && !classReport && selectedClassId && selectedClassId !== "__all" && (
          <Card className="rounded-2xl border-0 shadow-sm no-print">
            <CardContent className="p-4 space-y-4">
              <div className="flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-emerald-500 dark:text-emerald-400" />
                <h3 className="text-sm font-bold text-emerald-700 dark:text-emerald-400" style={isUrdu ? urdu : undefined}>
                  {t("reports.quickStats")}
                </h3>
                <span className="text-xs text-muted-foreground" style={isUrdu ? urdu : undefined}>
                  — {classes.find(c => c.id === selectedClassId)?.name}
                </span>
              </div>
              {/* Attendance bar */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-muted-foreground" style={isUrdu ? urdu : undefined}>{t("reports.attendanceRatio")}</span>
                  <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">—</span>
                </div>
                <div className="h-2.5 rounded-full bg-muted overflow-hidden">
                  <div className="h-full rounded-full bg-gradient-to-l from-emerald-400 to-emerald-600 dark:from-emerald-500 dark:to-emerald-700 animate-pulse" style={{ width: "0%" }} />
                </div>
              </div>
              {/* Work completion bar */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-muted-foreground" style={isUrdu ? urdu : undefined}>{t("reports.workCompletionRatio")}</span>
                  <span className="text-xs font-bold text-amber-600 dark:text-amber-400">—</span>
                </div>
                <div className="h-2.5 rounded-full bg-muted overflow-hidden">
                  <div className="h-full rounded-full bg-gradient-to-l from-amber-400 to-amber-600 dark:from-amber-500 dark:to-amber-700 animate-pulse" style={{ width: "0%" }} />
                </div>
              </div>
              {/* Student count bar */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-muted-foreground" style={isUrdu ? urdu : undefined}>{t("reports.studentCount")}</span>
                  <span className="text-xs font-bold text-purple-600 dark:text-purple-400">
                    {filteredStudents.filter(s => s.currentClassId === selectedClassId).length}
                  </span>
                </div>
                <div className="h-2.5 rounded-full bg-muted overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-l from-purple-400 to-purple-600"
                    style={{ width: `${Math.min((filteredStudents.filter(s => s.currentClassId === selectedClassId).length / Math.max(students.length, 1)) * 100, 100)}%` }}
                  />
                </div>
              </div>
              <p className="text-[10px] text-center text-muted-foreground" style={isUrdu ? urdu : undefined}>
                {t("reports.noDataForPeriod")}
              </p>
            </CardContent>
          </Card>
        )}

        {/* ── Data Available Preview (Individual) ── */}
        {reportMode === "individual" && !report && isStep2Complete && (
          <Card className="rounded-2xl border-0 shadow-sm no-print bg-gradient-to-br from-card to-emerald-50/30 dark:to-emerald-900/5">
            <CardContent className="p-4">
              <div className="flex items-center gap-2 mb-3">
                <BookOpen className="h-4 w-4 text-emerald-500 dark:text-emerald-400" />
                <h3 className="text-sm font-bold text-emerald-700 dark:text-emerald-400" style={isUrdu ? urdu : undefined}>
                  {t("reports.dataAvailable")}
                </h3>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 sm:gap-2">
                {[
                  { label: t("reports.attendance"), icon: <ClipboardCheck className="h-3.5 w-3.5" />, available: !!fromDate && !!toDate },
                  { label: t("reports.sabaq"), icon: <BookOpen className="h-3.5 w-3.5" />, available: !!fromDate && !!toDate },
                  { label: t("reports.sabqi"), icon: <TrendingUp className="h-3.5 w-3.5" />, available: !!fromDate && !!toDate },
                  { label: t("reports.manzil"), icon: <GraduationCap className="h-3.5 w-3.5" />, available: !!fromDate && !!toDate },
                ].map((item, i) => (
                  <div
                    key={i}
                    className={`flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-[11px] font-medium ${
                      item.available
                        ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-900/20 dark:text-emerald-400"
                        : "bg-muted/50 text-muted-foreground"
                    }`}
                    style={isUrdu ? urdu : undefined}
                  >
                    {item.icon}
                    {item.label}
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* ── Class Mode: Filters ── */}
        {reportMode === "class" && (
          <Card className="rounded-2xl border-0 shadow-sm no-print bg-gradient-to-br from-emerald-50/40 via-card to-emerald-50/20 dark:from-emerald-900/10 dark:via-card dark:to-emerald-900/5">
            <CardContent className="p-5 space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {/* Class Filter */}
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <Users className="h-4 w-4 text-emerald-500 dark:text-emerald-400" />
                    <Label style={isUrdu ? urdu : undefined}>{t("reports.selectClass")}</Label>
                  </div>
                  <Select
                    value={selectedClassId}
                    onValueChange={(val) => {
                      setSelectedClassId(val === "__all" ? "" : val);
                      setClassReport(null);
                    }}
                  >
                    <SelectTrigger className="w-full" style={isUrdu ? urdu : undefined}>
                      <SelectValue placeholder={t("reports.selectClass")} />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__all">{t("reports.selectClass")}</SelectItem>
                      {classes.map((c) => (
                        <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Show class info */}
                {selectedClassId && selectedClassId !== "__all" && (
                  <div className="space-y-2">
                    <Label style={isUrdu ? urdu : undefined}>{t("reports.selectClass")}</Label>
                    <div className="flex items-center gap-2 h-10 px-3 rounded-xl border bg-emerald-50/60 dark:bg-emerald-900/10 border-emerald-200 dark:border-emerald-800">
                      <Users className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                      <span className="font-bold text-emerald-700 dark:text-emerald-400" style={isUrdu ? urdu : undefined}>
                        {classes.find(c => c.id === selectedClassId)?.name || selectedClassId}
                      </span>
                    </div>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {/* Period Type */}
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <CalendarDays className="h-4 w-4 text-emerald-500 dark:text-emerald-400" />
                    <Label style={isUrdu ? urdu : undefined}>{t("reports.selectPeriod")}</Label>
                  </div>
                  <Select
                    value={reportType === "yearly" ? "monthly" : reportType}
                    onValueChange={(val) => {
                      setReportType(val as "weekly" | "monthly");
                      const today = new Date();
                      const from = new Date();
                      if (val === "weekly") {
                        from.setDate(from.getDate() - 7);
                      } else {
                        from.setMonth(from.getMonth() - 1);
                      }
                      setFromDate(from.toISOString().split("T")[0]);
                      setToDate(today.toISOString().split("T")[0]);
                    }}
                  >
                    <SelectTrigger className="w-full" style={isUrdu ? urdu : undefined}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="weekly">{t("reports.weekly")}</SelectItem>
                      <SelectItem value="monthly">{t("reports.monthly")}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {/* From Date */}
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <Calendar className="h-4 w-4 text-emerald-500 dark:text-emerald-400" />
                    <Label style={isUrdu ? urdu : undefined}>{t("reports.date")} {t("reports.fromDate")}</Label>
                  </div>
                  <Input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} dir="ltr" className="text-right" />
                </div>

                {/* To Date */}
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <Calendar className="h-4 w-4 text-emerald-500 dark:text-emerald-400" />
                    <Label style={isUrdu ? urdu : undefined}>{t("reports.date")} {t("reports.toDate")}</Label>
                  </div>
                  <Input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} dir="ltr" className="text-right" />
                </div>
              </div>

              {/* Generate Button */}
              <Button
                onClick={handleGenerate}
                disabled={reportLoading || !canGenerate}
                className="w-full sm:w-auto bg-gradient-to-l from-emerald-600 to-emerald-500 hover:from-emerald-700 hover:to-emerald-600 text-white rounded-2xl shadow-md shadow-emerald-200 dark:shadow-emerald-900/30 gap-2"
                style={isUrdu ? urdu : undefined}
              >
                {reportLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileText className="h-4 w-4" />}
                {t("reports.generateReport")}
              </Button>
            </CardContent>
          </Card>
        )}

        {/* ── Individual Report Display ── */}
        {reportMode === "individual" && report && (
          <div id="report-printable">
            <IndividualReportCard report={report} reportType={reportType} />

            {/* ── Action Buttons ── */}
            <div className="flex flex-wrap justify-center gap-3 mt-6 no-print">
              <Button
                variant="outline"
                className="gap-2 rounded-xl border-muted-foreground/20 hover:bg-muted/50 min-w-[120px]"
                onClick={resetIndividualFlow}
                style={isUrdu ? urdu : undefined}
              >
                <X className="h-4 w-4" />
                {t("common.cancel")}
              </Button>
              <Button
                variant="outline"
                className="gap-2 rounded-xl border-blue-300 dark:border-blue-700 text-blue-700 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900/20 min-w-[120px]"
                onClick={handlePrint}
                style={isUrdu ? urdu : undefined}
              >
                <Printer className="h-4 w-4" />
                {t("reports.printReport")}
              </Button>
              <Button
                className="gap-2 bg-[#25D366] hover:bg-[#20BD5A] text-white rounded-xl min-w-[120px]"
                onClick={handleWhatsApp}
                style={isUrdu ? urdu : undefined}
              >
                <MessageCircle className="h-4 w-4" />
                {t("reports.whatsappShare")}
              </Button>
            </div>
          </div>
        )}

        {/* ── Class Report Display ── */}
        {reportMode === "class" && classReport && (
          <div id="report-printable">
            <ClassReportCard data={classReport} />

            {/* ── Action Buttons ── */}
            <div className="flex flex-wrap justify-center gap-3 mt-6 no-print">
              <Button
                variant="outline"
                className="gap-2 rounded-xl border-muted-foreground/20 hover:bg-muted/50 min-w-[120px]"
                onClick={() => { setClassReport(null); setCurrentStep(1); }}
                style={isUrdu ? urdu : undefined}
              >
                <X className="h-4 w-4" />
                {t("common.cancel")}
              </Button>
              <Button
                variant="outline"
                className="gap-2 rounded-xl border-blue-300 dark:border-blue-700 text-blue-700 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900/20 min-w-[120px]"
                onClick={handlePrint}
                style={isUrdu ? urdu : undefined}
              >
                <Printer className="h-4 w-4" />
                {t("reports.printReport")}
              </Button>
              <Button
                className="gap-2 bg-[#25D366] hover:bg-[#20BD5A] text-white rounded-xl min-w-[120px]"
                onClick={handleWhatsApp}
                style={isUrdu ? urdu : undefined}
              >
                <MessageCircle className="h-4 w-4" />
                {t("reports.whatsappShare")}
              </Button>
            </div>
          </div>
        )}

        {/* ── No report placeholder (only for class mode or when no data) ── */}
        {reportMode === "class" && !classReport && !reportLoading && (
          <Card className="rounded-2xl border-0 shadow-sm no-print">
            <CardContent className="py-12 text-center" style={isUrdu ? urdu : undefined}>
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-muted/50 mx-auto mb-4">
                <FileText className="h-7 w-7 text-muted-foreground/70" />
              </div>
              <p className="text-lg font-medium text-muted-foreground">{t("reports.classReport")}</p>
              <p className="text-sm text-muted-foreground mt-1">
                {t("reports.selectClass")}
              </p>
            </CardContent>
          </Card>
        )}
      </div>
    </>
  );
}
