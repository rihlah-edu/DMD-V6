// Static Quran data for client-side use
// This data is also in the database, but this provides quick access without API calls

export interface SurahInfo {
  id: number;
  nameUrdu: string;
  nameArabic: string;
  totalAyat: number;
}

export interface ParahInfo {
  id: number;
  name: string;
  startSurahId: number;
  startAyat: number;
  endSurahId: number;
  endAyat: number;
}

export const QUALITY_OPTIONS = [
  { value: "AALA", label: "اعلیٰ" },
  { value: "BEHTAR", label: "بہتر" },
  { value: "KAMZOR", label: "کمزور" },
] as const;

export const ATTENDANCE_OPTIONS = [
  { value: "PRESENT", label: "حاضر", color: "bg-emerald-100 text-emerald-800" },
  { value: "ABSENT", label: "غائب", color: "bg-red-100 text-red-800" },
  { value: "LEAVE", label: "چھٹی", color: "bg-amber-100 text-amber-800" },
  { value: "HOLIDAY", label: "تعطیل", color: "bg-slate-100 text-slate-800" },
] as const;

export const WEEKLY_HOLIDAY_OPTIONS = [
  { value: "FRIDAY", label: "جمعہ" },
  { value: "SATURDAY", label: "ہفتہ" },
  { value: "SUNDAY", label: "اتوار" },
] as const;

export const FONT_SIZE_OPTIONS = [
  { value: "SMALL", label: "چھوٹا" },
  { value: "MEDIUM", label: "درمیانہ" },
  { value: "LARGE", label: "بڑا" },
] as const;

export const AUTO_BACKUP_OPTIONS = [
  { value: "NONE", label: "کوئی نہیں" },
  { value: "DAILY", label: "روزانہ" },
  { value: "WEEKLY", label: "ہفتہ وار" },
  { value: "MONTHLY", label: "ماہانہ" },
] as const;

// Format date to Urdu-friendly display
export function formatDateUrdu(dateStr: string): string {
  const date = new Date(dateStr);
  const options: Intl.DateTimeFormatOptions = {
    year: "numeric",
    month: "long",
    day: "numeric",
  };
  return date.toLocaleDateString("ur-PK", options);
}

// Get quality label in Urdu
export function getQualityLabel(quality: string | null): string {
  switch (quality) {
    case "AALA": return "اعلیٰ";
    case "BEHTAR": return "بہتر";
    case "KAMZOR": return "کمزور";
    default: return "-";
  }
}

// Get quality color class
export function getQualityColor(quality: string | null): string {
  switch (quality) {
    case "AALA": return "bg-emerald-100 text-emerald-800";
    case "BEHTER": return "bg-amber-100 text-amber-800";
    case "KAMZOR": return "bg-red-100 text-red-800";
    default: return "bg-slate-100 text-slate-800";
  }
}

// Get role label in Urdu
export function getRoleLabel(role: string): string {
  switch (role) {
    case "ADMIN": return "ایڈمن";
    case "NAZIM": return "ناظم";
    case "USTAD": return "استاد";
    case "MUMTAHIN": return "ممتحن";
    case "PARENT": return "والد";
    default: return role;
  }
}

// Get attendance label
export function getAttendanceLabel(status: string): string {
  switch (status) {
    case "PRESENT": return "حاضر";
    case "ABSENT": return "غائب";
    case "LEAVE": return "چھٹی";
    case "HOLIDAY": return "تعطیل";
    default: return status;
  }
}

// Calculate age from DOB
export function calculateAge(dob: Date | string | null): number | null {
  if (!dob) return null;
  const birthDate = new Date(dob);
  const today = new Date();
  let age = today.getFullYear() - birthDate.getFullYear();
  const m = today.getMonth() - birthDate.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
    age--;
  }
  return age;
}
