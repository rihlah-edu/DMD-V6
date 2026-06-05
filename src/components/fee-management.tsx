"use client";

import { useState, useEffect, useCallback } from "react";
import { useSession } from "next-auth/react";
import { useTranslation } from "@/lib/i18n";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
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
import {
  Wallet,
  TrendingUp,
  IndianRupee,
  AlertCircle,
  CheckCircle2,
  Clock,
  Loader2,
  Plus,
  Eye,
  CreditCard,
  MessageCircle,
} from "lucide-react";
import { toast } from "@/hooks/use-toast";

// ─── Urdu font style helper ──────────────────────────────────
const urdu = { fontFamily: "var(--urdu-font-family)" } as const;

// ─── Session user type ───────────────────────────────────────
interface SessionUser {
  id?: string;
  name?: string;
  email?: string;
  role?: string;
  isPremium?: boolean;
  madrasaId?: string;
  madrasaName?: string;
}

// ─── Data types ──────────────────────────────────────────────
interface FeeRecordData {
  id: string;
  studentId: string;
  madrasaId: string;
  month: number;
  year: number;
  baseAmount: number;
  discountPercent: number;
  payableAmount: number;
  paidAmount: number;
  status: "UNPAID" | "PARTIAL" | "PAID";
  dueDate: string | null;
  paidAt: string | null;
  notes: string | null;
  createdAt: string;
  student: {
    id: string;
    name: string;
    fatherName: string;
    fatherWhatsapp: string | null;
    rollNumber: string;
    currentClassId: string;
    currentClass: { id: string; name: string };
  };
  payments: FeePaymentData[];
}

interface FeePaymentData {
  id: string;
  amount: number;
  paymentMethod: string;
  paymentRef: string | null;
  receivedBy: string;
  notes: string | null;
  createdAt: string;
}

interface ClassOption {
  id: string;
  name: string;
}

interface FeeStats {
  totalExpected: number;
  totalCollected: number;
  totalOutstanding: number;
  collectionRate: number;
  statusCounts: { UNPAID: number; PARTIAL: number; PAID: number };
  totalRecords: number;
}

const MONTHS = [
  { value: 1, en: "January", ur: "جنوری" },
  { value: 2, en: "February", ur: "فروری" },
  { value: 3, en: "March", ur: "مارچ" },
  { value: 4, en: "April", ur: "اپریل" },
  { value: 5, en: "May", ur: "مئی" },
  { value: 6, en: "June", ur: "جون" },
  { value: 7, en: "July", ur: "جولائی" },
  { value: 8, en: "August", ur: "اگست" },
  { value: 9, en: "September", ur: "ستمبر" },
  { value: 10, en: "October", ur: "اکتوبر" },
  { value: 11, en: "November", ur: "نومبر" },
  { value: 12, en: "December", ur: "دسمبر" },
];

const PAYMENT_METHODS = ["CASH", "BANK", "JAZZCASH", "EASYPAISA", "OTHER"];

function formatAmount(amount: number): string {
  return `Rs ${amount.toLocaleString()}`;
}

function getStatusBadge(status: string, isUrdu: boolean) {
  switch (status) {
    case "PAID":
      return (
        <Badge className="bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-900/20 dark:text-emerald-400 dark:border-emerald-800 text-xs rounded-lg" style={isUrdu ? urdu : undefined}>
          <CheckCircle2 className="h-3 w-3 mr-1" />
          {isUrdu ? "ادا شدہ" : "Paid"}
        </Badge>
      );
    case "PARTIAL":
      return (
        <Badge className="bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-900/20 dark:text-amber-400 dark:border-amber-800 text-xs rounded-lg" style={isUrdu ? urdu : undefined}>
          <Clock className="h-3 w-3 mr-1" />
          {isUrdu ? "جزوی" : "Partial"}
        </Badge>
      );
    default:
      return (
        <Badge className="bg-red-100 text-red-700 border-red-200 dark:bg-red-900/20 dark:text-red-400 dark:border-red-800 text-xs rounded-lg" style={isUrdu ? urdu : undefined}>
          <AlertCircle className="h-3 w-3 mr-1" />
          {isUrdu ? "ادائیگی نہیں" : "Unpaid"}
        </Badge>
      );
  }
}

function getPaymentMethodLabel(method: string, isUrdu: boolean): string {
  switch (method) {
    case "CASH": return isUrdu ? "نقد" : "Cash";
    case "BANK": return isUrdu ? "بینک ٹرانسفر" : "Bank Transfer";
    case "JAZZCASH": return isUrdu ? "جیز کیش" : "JazzCash";
    case "EASYPAISA": return isUrdu ? "ایزی پیزا" : "EasyPaisa";
    case "OTHER": return isUrdu ? "دیگر" : "Other";
    default: return method;
  }
}

// ═══════════════════════════════════════════════════════════════
// FEE MANAGEMENT COMPONENT
// ═══════════════════════════════════════════════════════════════
export default function FeeManagement() {
  const { data: session } = useSession();
  const { t, dir, isUrdu } = useTranslation();

  const user = session?.user as SessionUser | undefined;
  const madrasaId = user?.madrasaId || "";

  // ── State ──
  const now = new Date();
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const [feeRecords, setFeeRecords] = useState<FeeRecordData[]>([]);
  const [stats, setStats] = useState<FeeStats | null>(null);
  const [classes, setClasses] = useState<ClassOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [classFilter, setClassFilter] = useState("ALL");

  // ── Generate dialog ──
  const [showGenerateDialog, setShowGenerateDialog] = useState(false);
  const [generateClassId, setGenerateClassId] = useState("");
  const [generateLoading, setGenerateLoading] = useState(false);

  // ── Collect payment dialog ──
  const [showCollectDialog, setShowCollectDialog] = useState(false);
  const [collectRecord, setCollectRecord] = useState<FeeRecordData | null>(null);
  const [collectAmount, setCollectAmount] = useState("");
  const [collectMethod, setCollectMethod] = useState("CASH");
  const [collectRef, setCollectRef] = useState("");
  const [collectNotes, setCollectNotes] = useState("");
  const [collectLoading, setCollectLoading] = useState(false);

  // ── Detail dialog ──
  const [showDetailDialog, setShowDetailDialog] = useState(false);
  const [detailRecord, setDetailRecord] = useState<FeeRecordData | null>(null);

  // ── Fetch fee records ──
  const fetchFeeRecords = useCallback(async () => {
    if (!madrasaId) { setLoading(false); return; }
    try {
      const params = new URLSearchParams({
        madrasaId,
        month: String(month),
        year: String(year),
      });
      if (statusFilter !== "ALL") params.set("status", statusFilter);
      if (classFilter !== "ALL") params.set("classId", classFilter);

      const res = await fetch(`/api/fees?${params}`);
      if (res.ok) {
        const data = await res.json();
        setFeeRecords(data.feeRecords || []);
      }
    } catch {
      toast({ title: isUrdu ? "فیس ریکارڈ لوڈ نہیں ہوئے" : "Error loading fee records", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }, [madrasaId, month, year, statusFilter, classFilter, isUrdu]);

  // ── Fetch stats ──
  const fetchStats = useCallback(async () => {
    if (!madrasaId) return;
    try {
      const res = await fetch(`/api/fees/stats?madrasaId=${madrasaId}&month=${month}&year=${year}`);
      if (res.ok) {
        const data = await res.json();
        setStats(data);
      }
    } catch {
      // silent
    }
  }, [madrasaId, month, year]);

  // ── Fetch classes ──
  useEffect(() => {
    if (!madrasaId) return;
    fetch(`/api/classes?madrasaId=${madrasaId}`)
      .then((res) => res.json())
      .then((data) => setClasses(data.classes || []))
      .catch(() => {});
  }, [madrasaId]);

  useEffect(() => {
    fetchFeeRecords();
    fetchStats();
  }, [fetchFeeRecords, fetchStats]);

  // ── Generate fees ──
  const handleGenerateFees = async () => {
    setGenerateLoading(true);
    try {
      const res = await fetch("/api/fees", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          madrasaId,
          classId: generateClassId || undefined,
          month,
          year,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed");

      toast({
        title: isUrdu ? "فیس ریکارڈ کامیابی سے بن گئے" : "Fee records generated successfully",
        description: `${data.generated} ${isUrdu ? "ریکارڈ بنائے گئے" : "records generated"}`,
      });
      setShowGenerateDialog(false);
      setGenerateClassId("");
      fetchFeeRecords();
      fetchStats();
    } catch (err: any) {
      toast({ title: err.message || (isUrdu ? "فیس بنانے میں مسئلہ" : "Error generating fees"), variant: "destructive" });
    } finally {
      setGenerateLoading(false);
    }
  };

  // ── Collect payment ──
  const handleCollectPayment = async () => {
    if (!collectRecord || !collectAmount || Number(collectAmount) <= 0) return;
    setCollectLoading(true);
    try {
      const res = await fetch("/api/fees/pay", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          feeRecordId: collectRecord.id,
          amount: Number(collectAmount),
          paymentMethod: collectMethod,
          paymentRef: collectRef || undefined,
          notes: collectNotes || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed");

      toast({ title: isUrdu ? "ادائیگی کامیابی سے ریکارڈ ہو گئی" : "Payment recorded successfully" });
      setShowCollectDialog(false);
      setCollectRecord(null);
      setCollectAmount("");
      setCollectMethod("CASH");
      setCollectRef("");
      setCollectNotes("");
      fetchFeeRecords();
      fetchStats();
    } catch (err: any) {
      toast({ title: err.message || (isUrdu ? "ادائیگی ریکارڈ میں مسئلہ" : "Error recording payment"), variant: "destructive" });
    } finally {
      setCollectLoading(false);
    }
  };

  // ── Open collect dialog ──
  const openCollectDialog = (record: FeeRecordData) => {
    setCollectRecord(record);
    const remaining = record.payableAmount - record.paidAmount;
    setCollectAmount(String(remaining));
    setCollectMethod("CASH");
    setCollectRef("");
    setCollectNotes("");
    setShowCollectDialog(true);
  };

  // ── Open detail dialog ──
  const openDetailDialog = (record: FeeRecordData) => {
    setDetailRecord(record);
    setShowDetailDialog(true);
  };

  // ── WhatsApp message generation ──
  const getMonthName = (monthNum: number, isUr: boolean) => {
    const m = MONTHS.find((mo) => mo.value === monthNum);
    return m ? (isUr ? m.ur : m.en) : "";
  };

  const openWhatsApp = (record: FeeRecordData) => {
    const phone = record.student.fatherWhatsapp;
    if (!phone) {
      toast({
        title: isUrdu ? "واٹس ایپ نمبر نہیں ملا" : "WhatsApp number not found",
        description: isUrdu
          ? `${record.student.fatherName} کا واٹس ایپ نمبر دستیاب نہیں`
          : `No WhatsApp number available for ${record.student.fatherName}`,
        variant: "destructive",
      });
      return;
    }

    const madrasaName = user?.madrasaName || (isUrdu ? "مدرسہ" : "Madrasa");
    const monthName = getMonthName(record.month, isUrdu);
    const remaining = record.payableAmount - record.paidAmount;

    let message: string;

    if (record.status === "PAID") {
      // ── Paid confirmation message (professional & official) ──
      if (isUrdu) {
        const paidDate = record.paidAt
          ? new Date(record.paidAt).toLocaleDateString("ur-PK", { day: "numeric", month: "long", year: "numeric" })
          : "";
        message =
          `السلام علیکم!\n\n` +
          `محترم ${record.student.fatherName} صاحب،\n\n` +
          `${madrasaName} کی طرف سے باقاعدہ اطلاع دی جاتی ہے کہ آپ کے فرزند ${record.student.name} کی ${monthName} ${record.year} کی ماہانہ فیس Rs ${record.paidAmount.toLocaleString()}/- وصول ہو چکی ہے۔${paidDate ? ` ادائیگی کی تاریخ: ${paidDate}` : ""}\n\n` +
          `ادائیگی کی تصدیق کا یہ ریکارڈ محفوظ رکھیں۔ مستقبل میں کسی بھی حوالے کے لیے یہ تصدیقی نوٹ پیش کیا جا سکتا ہے۔\n\n` +
          `ادائیگی کے لیے شکریہ۔\n\n` +
          `ادارہ ${madrasaName}\n` +
          `انتظامیہ`;
      } else {
        const paidDate = record.paidAt
          ? new Date(record.paidAt).toLocaleDateString("en-PK", { day: "numeric", month: "long", year: "numeric" })
          : "";
        message =
          `Assalam-o-Alaikum!\n\n` +
          `Dear ${record.student.fatherName},\n\n` +
          `This is an official confirmation from ${madrasaName} that the monthly fee of Rs ${record.paidAmount.toLocaleString()}/- for ${monthName} ${record.year} for your child ${record.student.name} has been received.${paidDate ? ` Payment Date: ${paidDate}` : ""}\n\n` +
          `Please retain this confirmation for your records. This acknowledgement may be presented for any future reference.\n\n` +
          `Thank you for your payment.\n\n` +
          `${madrasaName}\n` +
          `Administration`;
      }
    } else {
      // ── Unpaid/Partial reminder message (professional & official) ──
      const amountStr = record.status === "PARTIAL"
        ? `Rs ${remaining.toLocaleString()}/-`
        : `Rs ${record.payableAmount.toLocaleString()}/-`;
      const dueDateStr = record.dueDate
        ? (isUrdu
            ? new Date(record.dueDate).toLocaleDateString("ur-PK", { day: "numeric", month: "long", year: "numeric" })
            : new Date(record.dueDate).toLocaleDateString("en-PK", { day: "numeric", month: "long", year: "numeric" }))
        : "";

      if (isUrdu) {
        const partialInfo = record.status === "PARTIAL"
          ? `\nادائیگی کی تفصیل: کل واجب الادا Rs ${record.payableAmount.toLocaleString()}/-، وصول Rs ${record.paidAmount.toLocaleString()}/-، بقایا Rs ${remaining.toLocaleString()}/-`
          : "";
        message =
          `السلام علیکم!\n\n` +
          `محترم ${record.student.fatherName} صاحب،\n\n` +
          `${madrasaName} کی طرف سے اطلاع دی جاتی ہے کہ آپ کے فرزند ${record.student.name} کی ${monthName} ${record.year} کی ماہانہ فیس ${amountStr} ابھی تک وصول نہیں ہوئی ہے۔${dueDateStr ? ` آخری تاریخ: ${dueDateStr}` : ""}${partialInfo}\n\n` +
          `براہ کرم فیس کی ادائیگی کے لیے ہدایت فرمائیں تاکہ آپ کے فرزند کے تعلیمی عمل میں کوئی رکاوٹ نہ آئے اور ادارے کا نظام کار بروقت جاری رہے۔\n\n` +
          `ادائیگی کے لیے آپ مدرسہ کے دفتر میں حاضر ہو سکتے ہیں یا متعلقہ ذرائع سے رقم منتقل کر سکتے ہیں۔\n\n` +
          `تعاون کا شکریہ۔\n\n` +
          `ادارہ ${madrasaName}\n` +
          `انتظامیہ`;
      } else {
        const partialInfo = record.status === "PARTIAL"
          ? `\nPayment Breakdown: Total Payable Rs ${record.payableAmount.toLocaleString()}/-, Received Rs ${record.paidAmount.toLocaleString()}/-, Outstanding Rs ${remaining.toLocaleString()}/-`
          : "";
        message =
          `Assalam-o-Alaikum!\n\n` +
          `Dear ${record.student.fatherName},\n\n` +
          `This is to notify you that the monthly fee of ${amountStr} for ${monthName} ${record.year} for your child ${record.student.name} is currently outstanding at ${madrasaName}.${dueDateStr ? ` Due Date: ${dueDateStr}` : ""}${partialInfo}\n\n` +
          `Kindly arrange the payment at your earliest convenience to ensure uninterrupted academic proceedings for your child and the smooth functioning of the institution.\n\n` +
          `Payments may be submitted at the madrasa office or through the designated payment methods.\n\n` +
          `Thank you for your cooperation.\n\n` +
          `${madrasaName}\n` +
          `Administration`;
      }
    }

    // Clean phone number (remove spaces, dashes, etc.) and ensure country code
    let cleanPhone = phone.replace(/[\s\-()]/g, "");
    if (cleanPhone.startsWith("0")) {
      cleanPhone = "92" + cleanPhone.substring(1); // Pakistan country code
    }
    if (!cleanPhone.startsWith("+")) {
      cleanPhone = "+" + cleanPhone;
    }

    const waUrl = `https://wa.me/${cleanPhone.replace("+", "")}?text=${encodeURIComponent(message)}`;
    window.open(waUrl, "_blank");
  };

  // ── Loading ──
  if (loading) {
    return (
      <div className="space-y-6" dir={dir}>
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-muted animate-pulse" />
          <div className="h-8 w-48 rounded-lg bg-muted animate-pulse" />
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Card key={i} className="rounded-2xl border-0 shadow-sm">
              <CardContent className="p-4"><div className="h-16 bg-muted animate-pulse rounded-lg" /></CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  // ═══════════════════════════════════════════════════════════
  // MAIN VIEW
  // ═══════════════════════════════════════════════════════════
  return (
    <div className="space-y-6" dir={dir}>
      {/* ── Gradient Header ── */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-bl from-emerald-600 via-emerald-500 to-teal-500 dark:from-emerald-800 dark:via-emerald-700 dark:to-teal-700 p-4 sm:p-6 shadow-lg shadow-emerald-500/20 dark:shadow-emerald-400/15">
        <div className="absolute inset-0 opacity-10">
          <div className="absolute top-0 right-0 w-32 h-32 rounded-full bg-white/20 -translate-y-8 translate-x-8" />
          <div className="absolute bottom-0 left-0 w-24 h-24 rounded-full bg-white/15 translate-y-6 -translate-x-6" />
        </div>
        <div className="relative flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3 sm:gap-4">
            <div className="flex h-11 w-11 sm:h-14 sm:w-14 items-center justify-center rounded-xl bg-white/20 backdrop-blur-sm border border-white/10 shrink-0">
              <Wallet className="h-6 w-6 sm:h-7 sm:w-7 text-white" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-white" style={isUrdu ? urdu : undefined}>
                {isUrdu ? "فیس کا انتظام" : "Fee Management"}
              </h1>
              <p className="text-sm text-white/70 mt-0.5" style={isUrdu ? urdu : undefined}>
                {isUrdu ? "ماہانہ فیس کا انتظام اور وصولی" : "Monthly fee management & collection"}
              </p>
            </div>
          </div>
          <Button
            onClick={() => setShowGenerateDialog(true)}
            className="bg-white/20 backdrop-blur-sm text-white border border-white/20 hover:bg-white/30 gap-2 rounded-xl"
            style={isUrdu ? urdu : undefined}
          >
            <Plus className="h-4 w-4" />
            {isUrdu ? "فیس بنائیں" : "Generate Fees"}
          </Button>
        </div>
      </div>

      {/* ── Stats Cards ── */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {/* Total Expected */}
        <Card className="rounded-2xl border-0 shadow-sm overflow-hidden">
          <div className="h-1 bg-gradient-to-l from-blue-400 to-blue-300 dark:from-blue-600 dark:to-blue-500" />
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 dark:bg-blue-900/20">
                <IndianRupee className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              </div>
              <span className="text-xs font-medium text-muted-foreground" style={isUrdu ? urdu : undefined}>
                {isUrdu ? "کل مطلوبہ" : "Total Expected"}
              </span>
            </div>
            <p className="text-lg font-bold" dir="ltr">{formatAmount(stats?.totalExpected || 0)}</p>
          </CardContent>
        </Card>

        {/* Total Collected */}
        <Card className="rounded-2xl border-0 shadow-sm overflow-hidden">
          <div className="h-1 bg-gradient-to-l from-emerald-400 to-emerald-300 dark:from-emerald-600 dark:to-emerald-500" />
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 dark:bg-emerald-900/20">
                <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              </div>
              <span className="text-xs font-medium text-muted-foreground" style={isUrdu ? urdu : undefined}>
                {isUrdu ? "کل وصول" : "Total Collected"}
              </span>
            </div>
            <p className="text-lg font-bold" dir="ltr">{formatAmount(stats?.totalCollected || 0)}</p>
          </CardContent>
        </Card>

        {/* Total Outstanding */}
        <Card className="rounded-2xl border-0 shadow-sm overflow-hidden">
          <div className="h-1 bg-gradient-to-l from-red-400 to-red-300 dark:from-red-600 dark:to-red-500" />
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-red-50 dark:bg-red-900/20">
                <AlertCircle className="h-4 w-4 text-red-600 dark:text-red-400" />
              </div>
              <span className="text-xs font-medium text-muted-foreground" style={isUrdu ? urdu : undefined}>
                {isUrdu ? "کل بقایا" : "Total Outstanding"}
              </span>
            </div>
            <p className="text-lg font-bold" dir="ltr">{formatAmount(stats?.totalOutstanding || 0)}</p>
          </CardContent>
        </Card>

        {/* Collection Rate */}
        <Card className="rounded-2xl border-0 shadow-sm overflow-hidden">
          <div className="h-1 bg-gradient-to-l from-amber-400 to-amber-300 dark:from-amber-600 dark:to-amber-500" />
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-50 dark:bg-amber-900/20">
                <TrendingUp className="h-4 w-4 text-amber-600 dark:text-amber-400" />
              </div>
              <span className="text-xs font-medium text-muted-foreground" style={isUrdu ? urdu : undefined}>
                {isUrdu ? "وصولی کی شرح" : "Collection Rate"}
              </span>
            </div>
            <p className="text-lg font-bold" dir="ltr">{stats?.collectionRate || 0}%</p>
          </CardContent>
        </Card>
      </div>

      {/* ── Filters ── */}
      <Card className="rounded-2xl border-0 shadow-sm">
        <CardContent className="p-4">
          <div className="flex flex-col sm:flex-row gap-3">
            {/* Month Selector */}
            <div className="flex items-center gap-2 flex-1">
              <Label className="text-xs font-medium shrink-0" style={isUrdu ? urdu : undefined}>
                {isUrdu ? "مہینہ" : "Month"}
              </Label>
              <Select value={String(month)} onValueChange={(v) => setMonth(Number(v))}>
                <SelectTrigger className="rounded-lg" style={isUrdu ? urdu : undefined}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {MONTHS.map((m) => (
                    <SelectItem key={m.value} value={String(m.value)}>
                      {isUrdu ? m.ur : m.en}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Year Selector */}
            <div className="flex items-center gap-2">
              <Label className="text-xs font-medium shrink-0" style={isUrdu ? urdu : undefined}>
                {isUrdu ? "سال" : "Year"}
              </Label>
              <Select value={String(year)} onValueChange={(v) => setYear(Number(v))}>
                <SelectTrigger className="w-24 rounded-lg">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {[2024, 2025, 2026].map((y) => (
                    <SelectItem key={y} value={String(y)}>{y}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <Separator orientation="vertical" className="hidden sm:block h-8" />

            {/* Status Filter */}
            <div className="flex items-center gap-2">
              <Label className="text-xs font-medium shrink-0" style={isUrdu ? urdu : undefined}>
                {isUrdu ? "حالت" : "Status"}
              </Label>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-28 rounded-lg" style={isUrdu ? urdu : undefined}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">{isUrdu ? "سب" : "All"}</SelectItem>
                  <SelectItem value="UNPAID">{isUrdu ? "ادائیگی نہیں" : "Unpaid"}</SelectItem>
                  <SelectItem value="PARTIAL">{isUrdu ? "جزوی" : "Partial"}</SelectItem>
                  <SelectItem value="PAID">{isUrdu ? "ادا شدہ" : "Paid"}</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Class Filter */}
            <div className="flex items-center gap-2">
              <Label className="text-xs font-medium shrink-0" style={isUrdu ? urdu : undefined}>
                {isUrdu ? "جماعت" : "Class"}
              </Label>
              <Select value={classFilter} onValueChange={setClassFilter}>
                <SelectTrigger className="w-32 rounded-lg" style={isUrdu ? urdu : undefined}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">{isUrdu ? "تمام جماعتیں" : "All Classes"}</SelectItem>
                  {classes.map((c) => (
                    <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* ── Fee Records Table ── */}
      <Card className="rounded-2xl border-0 shadow-sm">
        <CardHeader className="pb-3 bg-muted/30">
          <CardTitle className="flex items-center gap-2 text-base" style={isUrdu ? urdu : undefined}>
            <Wallet className="h-4 w-4 text-primary" />
            {isUrdu ? "فیس ریکارڈز" : "Fee Records"}
            <Badge variant="secondary" className="text-xs rounded-lg bg-emerald-50 text-emerald-700 border-0 dark:bg-emerald-900/20 dark:text-emerald-400">
              {feeRecords.length}
            </Badge>
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {feeRecords.length === 0 ? (
            <div className="py-16 text-center">
              <div className="flex justify-center mb-4">
                <div className="flex items-center justify-center h-16 w-16 rounded-2xl bg-muted/30">
                  <Wallet className="h-8 w-8 text-muted-foreground/80" />
                </div>
              </div>
              <p className="text-lg font-semibold text-foreground/70" style={isUrdu ? urdu : undefined}>
                {isUrdu ? "کوئی فیس ریکارڈ نہیں ملا" : "No fee records found"}
              </p>
              <p className="text-sm text-muted-foreground/80 mt-1.5 max-w-xs mx-auto" style={isUrdu ? urdu : undefined}>
                {isUrdu ? "فیس ریکارڈ بنانے کے لیے اوپر بٹن دبائیں" : "Generate fee records to see data here"}
              </p>
            </div>
          ) : (
            <div className="max-h-[60vh] overflow-y-auto overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/30 hover:bg-muted/30">
                    <TableHead className="text-right font-semibold" style={isUrdu ? urdu : undefined}>
                      {isUrdu ? "طالب علم" : "Student"}
                    </TableHead>
                    <TableHead className="text-right font-semibold" style={isUrdu ? urdu : undefined}>
                      {isUrdu ? "والد" : "Father"}
                    </TableHead>
                    <TableHead className="text-right font-semibold" style={isUrdu ? urdu : undefined}>
                      {isUrdu ? "رول نمبر" : "Roll No"}
                    </TableHead>
                    <TableHead className="text-right font-semibold" style={isUrdu ? urdu : undefined}>
                      {isUrdu ? "بنیاد رقم" : "Base Fee"}
                    </TableHead>
                    <TableHead className="text-right font-semibold" style={isUrdu ? urdu : undefined}>
                      {isUrdu ? "ڈسکاؤنٹ %" : "Discount %"}
                    </TableHead>
                    <TableHead className="text-right font-semibold" style={isUrdu ? urdu : undefined}>
                      {isUrdu ? "واجب الادا" : "Payable"}
                    </TableHead>
                    <TableHead className="text-right font-semibold" style={isUrdu ? urdu : undefined}>
                      {isUrdu ? "وصول" : "Paid"}
                    </TableHead>
                    <TableHead className="text-right font-semibold" style={isUrdu ? urdu : undefined}>
                      {isUrdu ? "حالت" : "Status"}
                    </TableHead>
                    <TableHead className="text-right font-semibold" style={isUrdu ? urdu : undefined}>
                      {isUrdu ? "عمل" : "Actions"}
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {feeRecords.map((record) => {
                    const remaining = record.payableAmount - record.paidAmount;
                    return (
                      <TableRow key={record.id} className="hover:bg-emerald-50/40 dark:hover:bg-emerald-900/10 transition-colors">
                        <TableCell className="font-medium" style={isUrdu ? urdu : undefined}>
                          <div className="flex items-center gap-2">
                            <span>{record.student.name}</span>
                            {record.student.fatherWhatsapp ? (
                              <Button
                                size="sm"
                                variant="outline"
                                className={`h-7 px-2 text-[11px] gap-1 rounded-lg font-medium border ${
                                  record.status === "PAID"
                                    ? "border-emerald-200 text-emerald-700 hover:bg-emerald-50 dark:border-emerald-800 dark:text-emerald-400 dark:hover:bg-emerald-900/20"
                                    : "border-amber-200 text-amber-700 hover:bg-amber-50 dark:border-amber-800 dark:text-amber-400 dark:hover:bg-amber-900/20"
                                }`}
                                onClick={() => openWhatsApp(record)}
                                title={
                                  record.status === "PAID"
                                    ? (isUrdu ? "تصدیقی پیغام واٹس ایپ پر بھیجیں" : "Send confirmation via WhatsApp")
                                    : (isUrdu ? "فیس اطلاع واٹس ایپ پر بھیجیں" : "Send fee notice via WhatsApp")
                                }
                                style={isUrdu ? urdu : undefined}
                              >
                                {/* WhatsApp Icon */}
                                <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="currentColor">
                                  <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
                                </svg>
                                {record.status === "PAID"
                                  ? (isUrdu ? "تصدیق" : "Confirm")
                                  : (isUrdu ? "اطلاع" : "Notify")
                                }
                              </Button>
                            ) : (
                              <span className="text-[10px] text-muted-foreground/70" style={isUrdu ? urdu : undefined}>
                                {isUrdu ? "نمبر نہیں" : "No number"}
                              </span>
                            )}
                          </div>
                        </TableCell>
                        <TableCell style={isUrdu ? urdu : undefined}>
                          {record.student.fatherName}
                        </TableCell>
                        <TableCell className="font-mono text-xs" dir="ltr">
                          {record.student.rollNumber}
                        </TableCell>
                        <TableCell dir="ltr">{formatAmount(record.baseAmount)}</TableCell>
                        <TableCell dir="ltr">{record.discountPercent}%</TableCell>
                        <TableCell className="font-semibold" dir="ltr">{formatAmount(record.payableAmount)}</TableCell>
                        <TableCell className="font-semibold text-emerald-600 dark:text-emerald-400" dir="ltr">{formatAmount(record.paidAmount)}</TableCell>
                        <TableCell>{getStatusBadge(record.status, isUrdu)}</TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1">
                            {record.status !== "PAID" && (
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-7 text-[11px] gap-1 rounded-lg border-emerald-200 text-emerald-700 hover:bg-emerald-50 dark:border-emerald-800 dark:text-emerald-400 dark:hover:bg-emerald-900/20"
                                onClick={() => openCollectDialog(record)}
                                style={isUrdu ? urdu : undefined}
                              >
                                <CreditCard className="h-3 w-3" />
                                {isUrdu ? "وصول" : "Collect"}
                              </Button>
                            )}
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-7 text-[11px] gap-1 rounded-lg"
                              onClick={() => openDetailDialog(record)}
                              style={isUrdu ? urdu : undefined}
                            >
                              <Eye className="h-3 w-3" />
                              {isUrdu ? "تفصیلات" : "Details"}
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* ═══════════════════════════════════════════════════════
          GENERATE FEES DIALOG
      ═══════════════════════════════════════════════════════ */}
      <Dialog open={showGenerateDialog} onOpenChange={setShowGenerateDialog}>
        <DialogContent dir={dir} className="max-w-[95vw] sm:max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle style={isUrdu ? urdu : undefined}>
              {isUrdu ? "فیس بنائیں" : "Generate Fees"}
            </DialogTitle>
            <DialogDescription style={isUrdu ? urdu : undefined}>
              {isUrdu ? "کسی جماعت کی ماہانہ فیس ریکارڈ بنائیں" : "Generate monthly fee records for a class"}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            {/* Month/Year display */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label style={isUrdu ? urdu : undefined}>{isUrdu ? "مہینہ" : "Month"}</Label>
                <Select value={String(month)} onValueChange={(v) => setMonth(Number(v))}>
                  <SelectTrigger className="rounded-lg" style={isUrdu ? urdu : undefined}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {MONTHS.map((m) => (
                      <SelectItem key={m.value} value={String(m.value)}>
                        {isUrdu ? m.ur : m.en}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label style={isUrdu ? urdu : undefined}>{isUrdu ? "سال" : "Year"}</Label>
                <Select value={String(year)} onValueChange={(v) => setYear(Number(v))}>
                  <SelectTrigger className="rounded-lg">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {[2024, 2025, 2026].map((y) => (
                      <SelectItem key={y} value={String(y)}>{y}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Class selector */}
            <div className="space-y-2">
              <Label style={isUrdu ? urdu : undefined}>{isUrdu ? "جماعت منتخب کریں" : "Select Class"}</Label>
              <Select value={generateClassId} onValueChange={setGenerateClassId}>
                <SelectTrigger className="rounded-lg" style={isUrdu ? urdu : undefined}>
                  <SelectValue placeholder={isUrdu ? "تمام جماعتیں" : "All Classes"} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">{isUrdu ? "تمام جماعتیں" : "All Classes"}</SelectItem>
                  {classes.map((c) => (
                    <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" onClick={() => setShowGenerateDialog(false)} className="rounded-lg" style={isUrdu ? urdu : undefined}>
              {isUrdu ? "منسوخ" : "Cancel"}
            </Button>
            <Button
              onClick={handleGenerateFees}
              disabled={generateLoading}
              className="bg-gradient-to-l from-emerald-600 to-emerald-500 hover:from-emerald-700 hover:to-emerald-600 dark:from-emerald-500 dark:to-emerald-400 dark:hover:from-emerald-600 dark:hover:to-emerald-500 text-white rounded-xl shadow-sm shadow-emerald-500/20 dark:shadow-emerald-400/15 gap-1.5"
              style={isUrdu ? urdu : undefined}
            >
              {generateLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
              {isUrdu ? "بنائیں" : "Generate"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ═══════════════════════════════════════════════════════
          COLLECT PAYMENT DIALOG
      ═══════════════════════════════════════════════════════ */}
      <Dialog open={showCollectDialog} onOpenChange={setShowCollectDialog}>
        <DialogContent dir={dir} className="max-w-[95vw] sm:max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle style={isUrdu ? urdu : undefined}>
              {isUrdu ? "ادائیگی وصول کریں" : "Collect Payment"}
            </DialogTitle>
            <DialogDescription style={isUrdu ? urdu : undefined}>
              {collectRecord && (
                <span>
                  {collectRecord.student.name} — {isUrdu ? "واجب الادا" : "Payable"}: {formatAmount(collectRecord.payableAmount)} | {isUrdu ? "باقی" : "Remaining"}: {formatAmount(collectRecord.payableAmount - collectRecord.paidAmount)}
                </span>
              )}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            {/* Payment Amount */}
            <div className="space-y-2">
              <Label style={isUrdu ? urdu : undefined}>{isUrdu ? "ادائیگی کی رقم" : "Payment Amount"}</Label>
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium text-muted-foreground shrink-0" style={isUrdu ? urdu : undefined}>Rs</span>
                <Input
                  type="number"
                  min={1}
                  value={collectAmount}
                  onChange={(e) => setCollectAmount(e.target.value)}
                  placeholder="0"
                  className="rounded-lg"
                  dir="ltr"
                />
              </div>
            </div>

            {/* Payment Method */}
            <div className="space-y-2">
              <Label style={isUrdu ? urdu : undefined}>{isUrdu ? "ادائیگی کا طریقہ" : "Payment Method"}</Label>
              <Select value={collectMethod} onValueChange={setCollectMethod}>
                <SelectTrigger className="rounded-lg" style={isUrdu ? urdu : undefined}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PAYMENT_METHODS.map((m) => (
                    <SelectItem key={m} value={m}>{getPaymentMethodLabel(m, isUrdu)}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Payment Reference */}
            <div className="space-y-2">
              <Label style={isUrdu ? urdu : undefined}>{isUrdu ? "ادائیگی کا حوالہ" : "Payment Reference"}</Label>
              <Input
                value={collectRef}
                onChange={(e) => setCollectRef(e.target.value)}
                placeholder={isUrdu ? "حوالہ نمبر (اختیاری)" : "Reference number (optional)"}
                className="rounded-lg"
                dir="ltr"
              />
            </div>

            {/* Notes */}
            <div className="space-y-2">
              <Label style={isUrdu ? urdu : undefined}>{isUrdu ? "نوٹ" : "Notes"}</Label>
              <Input
                value={collectNotes}
                onChange={(e) => setCollectNotes(e.target.value)}
                placeholder={isUrdu ? "نوٹ (اختیاری)" : "Notes (optional)"}
                className="rounded-lg"
                style={isUrdu ? urdu : undefined}
              />
            </div>
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" onClick={() => setShowCollectDialog(false)} className="rounded-lg" style={isUrdu ? urdu : undefined}>
              {isUrdu ? "منسوخ" : "Cancel"}
            </Button>
            <Button
              onClick={handleCollectPayment}
              disabled={collectLoading || !collectAmount || Number(collectAmount) <= 0}
              className="bg-gradient-to-l from-emerald-600 to-emerald-500 hover:from-emerald-700 hover:to-emerald-600 dark:from-emerald-500 dark:to-emerald-400 dark:hover:from-emerald-600 dark:hover:to-emerald-500 text-white rounded-xl shadow-sm shadow-emerald-500/20 dark:shadow-emerald-400/15 gap-1.5"
              style={isUrdu ? urdu : undefined}
            >
              {collectLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <CreditCard className="h-4 w-4" />}
              {isUrdu ? "وصول کریں" : "Collect"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ═══════════════════════════════════════════════════════
          FEE DETAIL DIALOG
      ═══════════════════════════════════════════════════════ */}
      <Dialog open={showDetailDialog} onOpenChange={setShowDetailDialog}>
        <DialogContent dir={dir} className="max-w-[95vw] sm:max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl">
          <DialogHeader>
            <DialogTitle style={isUrdu ? urdu : undefined}>
              {isUrdu ? "فیس کی تفصیلات" : "Fee Details"}
            </DialogTitle>
            <DialogDescription style={isUrdu ? urdu : undefined}>
              {detailRecord && detailRecord.student.name}
            </DialogDescription>
          </DialogHeader>
          {detailRecord && (
            <div className="space-y-4 py-2">
              {/* Fee Info */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <span className="text-xs text-muted-foreground" style={isUrdu ? urdu : undefined}>{isUrdu ? "طالب علم" : "Student"}</span>
                  <p className="font-medium text-sm" style={isUrdu ? urdu : undefined}>{detailRecord.student.name}</p>
                </div>
                <div className="space-y-1">
                  <span className="text-xs text-muted-foreground" style={isUrdu ? urdu : undefined}>{isUrdu ? "والد" : "Father"}</span>
                  <p className="font-medium text-sm" style={isUrdu ? urdu : undefined}>{detailRecord.student.fatherName}</p>
                </div>
                <div className="space-y-1">
                  <span className="text-xs text-muted-foreground" style={isUrdu ? urdu : undefined}>{isUrdu ? "رول نمبر" : "Roll No"}</span>
                  <p className="font-mono text-sm" dir="ltr">{detailRecord.student.rollNumber}</p>
                </div>
                <div className="space-y-1">
                  <span className="text-xs text-muted-foreground" style={isUrdu ? urdu : undefined}>{isUrdu ? "جماعت" : "Class"}</span>
                  <p className="font-medium text-sm" style={isUrdu ? urdu : undefined}>{detailRecord.student.currentClass?.name || "-"}</p>
                </div>
              </div>

              <Separator />

              {/* Amounts */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <span className="text-xs text-muted-foreground" style={isUrdu ? urdu : undefined}>{isUrdu ? "بنیاد رقم" : "Base Amount"}</span>
                  <p className="font-semibold text-sm" dir="ltr">{formatAmount(detailRecord.baseAmount)}</p>
                </div>
                <div className="space-y-1">
                  <span className="text-xs text-muted-foreground" style={isUrdu ? urdu : undefined}>{isUrdu ? "ڈسکاؤنٹ" : "Discount"}</span>
                  <p className="font-semibold text-sm" dir="ltr">{detailRecord.discountPercent}%</p>
                </div>
                <div className="space-y-1">
                  <span className="text-xs text-muted-foreground" style={isUrdu ? urdu : undefined}>{isUrdu ? "واجب الادا" : "Payable"}</span>
                  <p className="font-bold text-sm text-primary" dir="ltr">{formatAmount(detailRecord.payableAmount)}</p>
                </div>
                <div className="space-y-1">
                  <span className="text-xs text-muted-foreground" style={isUrdu ? urdu : undefined}>{isUrdu ? "وصول" : "Paid"}</span>
                  <p className="font-bold text-sm text-emerald-600 dark:text-emerald-400" dir="ltr">{formatAmount(detailRecord.paidAmount)}</p>
                </div>
                <div className="space-y-1">
                  <span className="text-xs text-muted-foreground" style={isUrdu ? urdu : undefined}>{isUrdu ? "باقی" : "Remaining"}</span>
                  <p className="font-bold text-sm text-red-600 dark:text-red-400" dir="ltr">{formatAmount(detailRecord.payableAmount - detailRecord.paidAmount)}</p>
                </div>
                <div className="space-y-1">
                  <span className="text-xs text-muted-foreground" style={isUrdu ? urdu : undefined}>{isUrdu ? "حالت" : "Status"}</span>
                  <div>{getStatusBadge(detailRecord.status, isUrdu)}</div>
                </div>
              </div>

              <Separator />

              {/* Payment History */}
              <div>
                <h4 className="font-semibold text-sm mb-3" style={isUrdu ? urdu : undefined}>
                  {isUrdu ? "ادائیگی کی تاریخ" : "Payment History"}
                </h4>
                {detailRecord.payments.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-4" style={isUrdu ? urdu : undefined}>
                    {isUrdu ? "ابھی کوئی ادائیگی نہیں" : "No payments yet"}
                  </p>
                ) : (
                  <div className="space-y-2">
                    {detailRecord.payments.map((payment) => (
                      <div key={payment.id} className="flex items-center justify-between p-3 rounded-xl bg-muted/30 border border-border/50">
                        <div className="space-y-1">
                          <p className="font-medium text-sm" dir="ltr">{formatAmount(payment.amount)}</p>
                          <div className="flex items-center gap-2 text-xs text-muted-foreground">
                            <span>{getPaymentMethodLabel(payment.paymentMethod, isUrdu)}</span>
                            {payment.paymentRef && (
                              <>
                                <span>·</span>
                                <span dir="ltr">{payment.paymentRef}</span>
                              </>
                            )}
                          </div>
                        </div>
                        <div className="text-xs text-muted-foreground" dir="ltr">
                          {new Date(payment.createdAt).toLocaleDateString()}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Collect Payment from Detail */}
              {detailRecord.status !== "PAID" && (
                <>
                  <Separator />
                  <Button
                    onClick={() => {
                      setShowDetailDialog(false);
                      setTimeout(() => openCollectDialog(detailRecord), 100);
                    }}
                    className="w-full bg-gradient-to-l from-emerald-600 to-emerald-500 hover:from-emerald-700 hover:to-emerald-600 dark:from-emerald-500 dark:to-emerald-400 dark:hover:from-emerald-600 dark:hover:to-emerald-500 text-white rounded-xl shadow-sm shadow-emerald-500/20 dark:shadow-emerald-400/15 gap-2"
                    style={isUrdu ? urdu : undefined}
                  >
                    <CreditCard className="h-4 w-4" />
                    {isUrdu ? "ادائیگی وصول کریں" : "Collect Payment"}
                  </Button>
                </>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
