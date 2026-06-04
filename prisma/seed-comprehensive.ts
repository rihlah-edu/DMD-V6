/**
 * ═══════════════════════════════════════════════════════════════════
 *  ڈیجیٹل مکتب ڈائری — Comprehensive Test Data Seed
 * ═══════════════════════════════════════════════════════════════════
 *
 *  Run:  bunx tsx prisma/seed-comprehensive.ts
 *
 *  This script populates "ٹیسٹ مدرسہ" with data as if the app
 *  has been used for 2 months with 3 classes and 40 students.
 *
 *  Includes: Classes, Teachers, Students, Attendance (60 days),
 *  Diary entries (50 days), Exams + Results, Holidays, Announcements,
 *  Parent accounts, and Backups.
 * ═══════════════════════════════════════════════════════════════════
 */

import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

// ─── Helpers ──────────────────────────────────────────────────────
function randomFrom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function randomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function randomQuality(): string {
  const r = Math.random();
  if (r < 0.40) return "AALA";
  if (r < 0.78) return "BEHTER";
  return "KAMZOR";
}

function weightedQuality(base: number): string {
  // base 0-1, higher = better student
  if (base > 0.7) return Math.random() > 0.2 ? "AALA" : "BEHTER";
  if (base > 0.3) return Math.random() > 0.5 ? "BEHTER" : (Math.random() > 0.5 ? "AALA" : "KAMZOR");
  return Math.random() > 0.3 ? "KAMZOR" : "BEHTER";
}

function dateStr(d: Date): string {
  // Prisma DateTime expects full ISO-8601 format
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0).toISOString();
}

function addDays(d: Date, days: number): Date {
  const r = new Date(d);
  r.setDate(r.getDate() + days);
  return r;
}

function isFriday(d: Date): boolean {
  return d.getDay() === 5;
}

// ─── Urdu Names ───────────────────────────────────────────────────
const STUDENT_NAMES = [
  "محمد احمد", "عبداللہ", "عبدالرحمن", "محمد عمر", "علی حسن",
  "ابراہیم", "یوسف", "بلال", "حامد", "زین",
  "طارق", "خالد", "سلیمان", "یحییٰ", "معاذ",
  "سعد", "فہد", "نوید", "وسیم", "شعیب",
  "آصف", "جاوید", "رفیق", "وحید", "نذیر",
  "عمران", "زاہد", "مختار", "راشد", "شاہد",
  "فاروق", "عادل", "حمزہ", "ہارون", "قاسم",
  "نصرت", "سمیع", "امجد", "تنویر", "عثمان",
];

const FATHER_NAMES = [
  "محمد اشرف", "غلام رسول", "محمد نواز", "عبدالستار", "محمد رمضان",
  "غلام احمد", "محمد اکرم", "عبدالقادر", "محمد یعقوب", "حاجی محمد",
  "مولا بخش", "الٰہی بخش", "محمد شریف", "غلام محمد", "عبدالحمید",
  "محمد افضل", "حافظ غلام", "محمد اسلم", "عبدالرشید", "ممتاز حسین",
  "محمد الطاف", "غلام علی", "محمد وسیم", "عبدالغفور", "محمد طاہر",
  "نبی بخش", "محمد حنیف", "فضل الٰہی", "محمد صادق", "عبدالرحیم",
  "محمد رفیق", "غلام نبی", "محمد شاہد", "عبدالکریم", "محمد سلیم",
  "خادم حسین", "محمد جمیل", "رحمت الٰہی", "محمد عمران", "عبداللطیف",
];

const TEACHER_NAMES = [
  "قاری محمد فیض", "حافظ عبدالرشید", "قاری عمران حسین", "حافظ مقبول احمد",
];

const CLASS_NAMES = [
  "حفظ اول",    // Beginning hifz — 14 students
  "حفظ دوم",    // Mid hifz — 14 students
  "حفظ سوم",    // Advanced hifz — 12 students
];

const ADDRESSES = [
  "محلہ عباسیہ، لاہور", "محلہ چوہدریاں، فیصل آباد", "ریلوے کالونی، ملتان",
  "محلہ حیدرآباد، کراچی", "کینٹونمنٹ، راولپنڈی", "محلہ صدیقیہ، پشاور",
  "گلبرگ، لاہور", "ماڈل ٹاؤن، گوجرانوالہ", "سیول لائنز، ملتان",
  "محلہ رحمانیہ، سیالکوٹ", "واٹر ورکس کالونی، لاہور", "پیپلز کالونی، فیصل آباد",
  "محلہ داؤدیہ، کراچی", "ایف سی ایریا، پشاور", "گارڈن ٹاؤن، لاہور",
];

const NOTES = [
  "اچھا کام", "مشق ضروری ہے", "بہتر ہو رہا ہے", "توجہ درکار",
  "غلطیاں کم ہو رہی ہیں", "بہت اچھا حافظہ ہے", "وقت پر سبق یاد نہیں ہوتا",
  "مشق کروائیں", "پھر سنائیں", "حوالہ دیں", "تجوید بہتر ہو گی",
  "نظم کے ساتھ پڑھیں", "دہرائیں", "گھر پر مشق کریں",
];

// Surah IDs for each class level
const CLASS_SURAHS: Record<number, number[]> = {
  0: [2, 3, 4],           // حفظ اول: Al-Baqarah, Aal-e-Imran, An-Nisa
  1: [5, 6, 7],           // حفظ دوم: Al-Ma'idah, Al-An'am, Al-A'raf
  2: [8, 9, 10, 11, 12],  // حفظ سوم: Al-Anfal through Yusuf
};

const MANZIL_PARAHS = [1, 2, 3, 5, 7, 10, 13, 15, 20, 25, 27, 30];

// ─── Student distribution per class ───────────────────────────────
const STUDENTS_PER_CLASS = [14, 14, 12]; // Total 40

// ═══════════════════════════════════════════════════════════════════
//  MAIN SEED FUNCTION
// ═══════════════════════════════════════════════════════════════════
async function main() {
  console.log("\n🌱 ڈیجیٹل مکتب ڈائری — Comprehensive Test Data Seed");
  console.log("════════════════════════════════════════════════════════\n");

  // ── 0. Find / Create Test Madrasa & Nazim ──────────────────────
  let nazim = await prisma.user.findFirst({ where: { username: "testnazim" } });
  let madrasa = nazim ? await prisma.madrasa.findFirst({ where: { nazimId: nazim.id } }) : null;

  if (!nazim || !madrasa) {
    // Run base seed first
    console.log("⚠️  Base seed data not found. Please run: bunx tsx prisma/seed.ts");
    console.log("   Then run this script again.\n");
    process.exit(1);
  }

  const madrasaId = madrasa.id;
  const nazimId = nazim.id;

  // Update madrasa name to "ٹیسٹ مدرسہ"
  await prisma.madrasa.update({
    where: { id: madrasaId },
    data: {
      name: "ٹیسٹ مدرسہ",
      address: "گلبرگ، لاہور",
      city: "لاہور",
      phone: "042-35761234",
      isPremium: true,
    },
  });

  // Ensure nazim is linked to madrasa
  if (!nazim.madrasaId) {
    await prisma.user.update({
      where: { id: nazimId },
      data: { madrasaId },
    });
  }

  console.log(`✅ مدرسہ: ٹیسٹ مدرسہ (${madrasaId})`);
  console.log(`✅ ناظم: ${nazim.name} (${nazimId})`);

  // ── 1. CLEAR EXISTING DATA FOR THIS MADRASA ─────────────────────
  console.log("\n🧹 Clearing existing data for test madrasa...");

  const existingClasses = await prisma.class.findMany({ where: { madrasaId }, select: { id: true } });
  const existingStudents = await prisma.student.findMany({ where: { madrasaId }, select: { id: true } });
  const existingExams = await prisma.exam.findMany({ where: { madrasaId }, select: { id: true } });
  const classIds = existingClasses.map(c => c.id);
  const studentIds = existingStudents.map(s => s.id);
  const examIds = existingExams.map(e => e.id);

  // Delete in correct order
  if (examIds.length > 0) {
    await prisma.resultMark.deleteMany({ where: { result: { examId: { in: examIds } } } });
    await prisma.result.deleteMany({ where: { examId: { in: examIds } } });
    await prisma.examinerClass.deleteMany({ where: { examiner: { examId: { in: examIds } } } });
    await prisma.examiner.deleteMany({ where: { examId: { in: examIds } } });
    await prisma.examCategory.deleteMany({ where: { examId: { in: examIds } } });
    await prisma.examClass.deleteMany({ where: { examId: { in: examIds } } });
    await prisma.exam.deleteMany({ where: { madrasaId } });
  }

  if (studentIds.length > 0) {
    const diaries = await prisma.diary.findMany({ where: { classId: { in: classIds } }, select: { id: true } });
    const diaryIds = diaries.map(d => d.id);
    if (diaryIds.length > 0) {
      await prisma.manzilEntry.deleteMany({ where: { diaryId: { in: diaryIds } } });
      await prisma.diary.deleteMany({ where: { id: { in: diaryIds } } });
    }
    await prisma.attendance.deleteMany({ where: { studentId: { in: studentIds } } });
    await prisma.classHistory.deleteMany({ where: { studentId: { in: studentIds } } });
    await prisma.parentStudent.deleteMany({ where: { studentId: { in: studentIds } } });
    await prisma.studentAuditLog.deleteMany({ where: { studentId: { in: studentIds } } });
    await prisma.studentSummary.deleteMany({ where: { studentId: { in: studentIds } } });
    await prisma.student.deleteMany({ where: { madrasaId } });
  }

  if (classIds.length > 0) {
    await prisma.classTeacher.deleteMany({ where: { classId: { in: classIds } } });
    await prisma.class.deleteMany({ where: { madrasaId } });
  }

  // Remove USTAD and PARENT users from this madrasa
  await prisma.classTeacher.deleteMany({ where: { teacher: { madrasaId } } });
  await prisma.parentStudent.deleteMany({ where: { parent: { madrasaId } } });
  await prisma.user.deleteMany({ where: { madrasaId, role: { in: ["USTAD", "PARENT"] } } });

  // Remove holidays, backups, announcements
  await prisma.holiday.deleteMany({ where: { madrasaId } });
  await prisma.backup.deleteMany({ where: { madrasaId } });
  await prisma.announcement.deleteMany({ where: { madrasaId } });

  console.log("   ✅ Existing data cleared");

  // ── 2. CREATE 3 CLASSES ─────────────────────────────────────────
  console.log("\n📚 Creating 3 classes...");
  const createdClasses = [];
  for (const name of CLASS_NAMES) {
    const cls = await prisma.class.create({ data: { name, madrasaId } });
    createdClasses.push(cls);
    console.log(`   ✅ ${name} (${cls.id})`);
  }

  // ── 3. CREATE 4 TEACHERS ────────────────────────────────────────
  console.log("\n👨‍🏫 Creating 4 teachers...");
  const createdTeachers = [];
  for (let i = 0; i < TEACHER_NAMES.length; i++) {
    const username = `ustad_test_${i + 1}`;
    const teacher = await prisma.user.create({
      data: {
        name: TEACHER_NAMES[i],
        username,
        phone: `030${randomInt(0, 9)}${randomInt(1000000, 9999999)}`,
        password: await bcrypt.hash("teacher123", 10),
        plainPassword: "teacher123",
        role: "USTAD",
        status: "APPROVED",
        madrasaId,
      },
    });
    createdTeachers.push(teacher);
    console.log(`   ✅ ${TEACHER_NAMES[i]} (${username} / teacher123)`);
  }

  // ── 4. ASSIGN TEACHERS TO CLASSES ──────────────────────────────
  console.log("\n🔗 Assigning teachers to classes...");
  // Teacher 0 → Class 0 (primary) + Class 1 (secondary)
  // Teacher 1 → Class 1 (primary) + Class 0 (secondary)
  // Teacher 2 → Class 2 (primary)
  // Teacher 3 → Class 2 (secondary) + Class 0 (substitute)
  const teacherAssignments = [
    [0, 1],   // Teacher 0 teaches Class 0 & 1
    [1, 0],   // Teacher 1 teaches Class 1 & 0
    [2],       // Teacher 2 teaches Class 2
    [2, 0],   // Teacher 3 teaches Class 2 & 0
  ];

  for (let tIdx = 0; tIdx < createdTeachers.length; tIdx++) {
    for (const cIdx of teacherAssignments[tIdx]) {
      await prisma.classTeacher.create({
        data: {
          classId: createdClasses[cIdx].id,
          teacherId: createdTeachers[tIdx].id,
        },
      });
    }
    console.log(`   ✅ ${TEACHER_NAMES[tIdx]} → ${teacherAssignments[tIdx].map(i => CLASS_NAMES[i]).join(", ")}`);
  }

  // ── 5. CREATE 40 STUDENTS ──────────────────────────────────────
  console.log("\n👦 Creating 40 students...");
  const createdStudents: Array<{
    id: string; name: string; fatherName: string; classId: string;
    classIdx: number; qualityBase: number; admissionDate: Date;
    fatherWhatsapp: string | null;
  }> = [];

  let globalIdx = 0;
  for (let classIdx = 0; classIdx < createdClasses.length; classIdx++) {
    const cls = createdClasses[classIdx];
    const count = STUDENTS_PER_CLASS[classIdx];

    for (let i = 0; i < count; i++) {
      const studentName = STUDENT_NAMES[globalIdx];
      const fatherName = FATHER_NAMES[globalIdx];
      const qualityBase = Math.random(); // Fixed quality base for consistent performance

      // DOB: age appropriate for class level
      const dobYear = classIdx === 0 ? randomInt(2013, 2016) :
                      classIdx === 1 ? randomInt(2011, 2014) :
                      randomInt(2009, 2013);

      const dob = new Date(dobYear, randomInt(0, 11), randomInt(1, 28));

      // Admission dates spread across 2023-2025
      const admYear = randomInt(2023, 2025);
      const admissionDate = new Date(admYear, randomInt(0, 11), randomInt(1, 28));

      // Roll number
      const day = String(admissionDate.getDate()).padStart(2, "0");
      const year = String(admissionDate.getFullYear()).slice(-2);
      const letter = String.fromCharCode(65 + (globalIdx % 26));
      const digits = String(globalIdx + 1).padStart(2, "0");
      const rollNumber = `${day}${year}${letter}${digits}`;

      // Check roll number uniqueness
      const existing = await prisma.student.findUnique({ where: { rollNumber } });

      const student = existing ? null : await prisma.student.create({
        data: {
          name: studentName,
          fatherName,
          dateOfBirth: dob,
          admissionDate,
          fatherWhatsapp: Math.random() > 0.2 ? `923${randomInt(100000000, 999999999)}` : null,
          homeAddress: randomFrom(ADDRESSES),
          rollNumber,
          currentClassId: cls.id,
          madrasaId,
          isActive: true,
        },
      });

      if (student) {
        // Class history
        await prisma.classHistory.create({
          data: {
            studentId: student.id,
            classId: cls.id,
            fromDate: admissionDate,
          },
        });

        createdStudents.push({
          id: student.id,
          name: studentName,
          fatherName,
          classId: cls.id,
          classIdx,
          qualityBase,
          admissionDate,
          fatherWhatsapp: student.fatherWhatsapp,
        });
      }

      globalIdx++;
    }
    console.log(`   ✅ ${CLASS_NAMES[classIdx]}: ${count} students`);
  }

  // ── 6. CREATE PARENT ACCOUNTS (for ~25 students) ────────────────
  console.log("\n👨‍👧 Creating parent accounts...");
  let parentCount = 0;
  const parentStudentCount = Math.min(25, createdStudents.length);
  for (let i = 0; i < parentStudentCount; i++) {
    const student = createdStudents[i];
    const parentUsername = `parent_${student.id.slice(-6)}`;
    const existingParent = await prisma.user.findUnique({ where: { username: parentUsername } });

    if (!existingParent) {
      const parentUser = await prisma.user.create({
        data: {
          name: `${student.fatherName} (والد)`,
          username: parentUsername,
          phone: student.fatherWhatsapp,
          password: await bcrypt.hash("parent123", 10),
          plainPassword: "parent123",
          role: "PARENT",
          status: "APPROVED",
          madrasaId,
        },
      });

      await prisma.parentStudent.create({
        data: {
          parentId: parentUser.id,
          studentId: student.id,
        },
      });
      parentCount++;
    }
  }
  console.log(`   ✅ ${parentCount} parent accounts created`);

  // ── 7. CREATE ATTENDANCE for ~60 days ──────────────────────────
  console.log("\n📋 Creating attendance for ~60 days...");
  const today = new Date();
  const twoMonthsAgo = addDays(today, -60);
  let attendanceCount = 0;

  // Get holiday dates for reference
  const holidays = await prisma.holiday.findMany({ where: { madrasaId } });

  for (let dayOffset = 0; dayOffset < 60; dayOffset++) {
    const date = addDays(today, -dayOffset);
    // Skip Fridays
    if (isFriday(date)) continue;

    const dStr = dateStr(date);

    for (const student of createdStudents) {
      // Attendance rate varies by student quality
      const attendanceRate = 0.88 + student.qualityBase * 0.10; // 88-98%
      const isPresent = Math.random() < attendanceRate;
      const isLeave = !isPresent && Math.random() > 0.35;

      await prisma.attendance.create({
        data: {
          studentId: student.id,
          date: dStr,
          status: isPresent ? "PRESENT" : isLeave ? "LEAVE" : "ABSENT",
          markedBy: nazimId,
          classId: student.classId,
        },
      });
      attendanceCount++;
    }
  }
  console.log(`   ✅ ${attendanceCount} attendance records created (~${60 - 8} active days × 40 students)`);

  // ── 8. CREATE DIARY ENTRIES for ~50 days ───────────────────────
  console.log("\n📖 Creating diary entries for ~50 days...");

  // Get surah data
  const surahs = await prisma.surah.findMany({ select: { id: true, totalAyat: true } });
  const surahMap = new Map(surahs.map(s => [s.id, s.totalAyat]));

  // Build class-teacher mapping
  const classTeacherMap = new Map<string, string>();
  for (let tIdx = 0; tIdx < createdTeachers.length; tIdx++) {
    for (const cIdx of teacherAssignments[tIdx]) {
      if (!classTeacherMap.has(createdClasses[cIdx].id)) {
        classTeacherMap.set(createdClasses[cIdx].id, createdTeachers[tIdx].id);
      }
    }
  }

  // Track each student's current surah/ayat progress
  const studentProgress = new Map<string, { surahId: number; ayatFrom: number; ayatTo: number }>();
  let diaryCount = 0;

  for (let dayOffset = 0; dayOffset < 50; dayOffset++) {
    const date = addDays(today, -dayOffset);
    if (isFriday(date)) continue;

    const dStr = dateStr(date);

    for (const student of createdStudents) {
      const teacherId = classTeacherMap.get(student.classId);
      if (!teacherId) continue;

      // ~92% of students have diary entries on a given day
      if (Math.random() > 0.92) continue;

      // Determine surah based on class level
      const classSurahs = CLASS_SURAHS[student.classIdx] || [2, 3];
      const sabaqSurahId = randomFrom(classSurahs);
      const totalAyat = surahMap.get(sabaqSurahId) || 286;

      // Get previous progress
      const prevProgress = studentProgress.get(student.id);
      let ayatFrom: number;
      let ayatTo: number;

      if (prevProgress && prevProgress.surahId === sabaqSurahId) {
        ayatFrom = prevProgress.ayatTo + 1;
        if (ayatFrom > totalAyat) {
          ayatFrom = randomInt(1, 10);
        }
      } else {
        ayatFrom = randomInt(1, Math.max(1, totalAyat - 10));
      }

      const lessonLength = randomInt(3, 8);
      ayatTo = Math.min(totalAyat, ayatFrom + lessonLength - 1);

      studentProgress.set(student.id, { surahId: sabaqSurahId, ayatFrom, ayatTo });

      // Quality based on student's base quality
      const sabaqQuality = weightedQuality(student.qualityBase);
      const sabaqErrors = sabaqQuality === "AALA" ? randomInt(0, 1) :
                          sabaqQuality === "BEHTER" ? randomInt(0, 3) :
                          randomInt(2, 6);

      // Sabqi
      const sabqiDelivered = Math.random() > 0.20;
      const sabqiQuality = sabqiDelivered ? weightedQuality(student.qualityBase + 0.05) : null;
      const sabqiErrors = sabqiDelivered ?
        (sabqiQuality === "AALA" ? randomInt(0, 1) :
         sabqiQuality === "BEHTER" ? randomInt(0, 3) :
         randomInt(2, 5)) : 0;

      // Note - 25% chance
      const note = Math.random() > 0.75 ? randomFrom(NOTES) : null;

      const diary = await prisma.diary.create({
        data: {
          studentId: student.id,
          date: dStr,
          ustadId: teacherId,
          classId: student.classId,
          sabaqSurahId,
          sabaqAyatFrom: ayatFrom,
          sabaqAyatTo: ayatTo,
          sabaqErrors,
          sabaqQuality,
          sabqiDelivered,
          sabqiErrors,
          sabqiQuality,
          note,
          isHoliday: false,
        },
      });

      // Manzil - 55% of students have manzil entries
      const hasManzil = Math.random() > 0.45;
      if (hasManzil) {
        const manzilCount = Math.random() > 0.65 ? 2 : 1;
        for (let mIdx = 0; mIdx < manzilCount; mIdx++) {
          const manzilParah = randomFrom(MANZIL_PARAHS);
          const manzilQuality = weightedQuality(student.qualityBase - 0.05);
          const manzilErrors = manzilQuality === "AALA" ? randomInt(0, 2) :
                               manzilQuality === "BEHTER" ? randomInt(1, 4) :
                               randomInt(3, 7);

          await prisma.manzilEntry.create({
            data: {
              diaryId: diary.id,
              parahId: manzilParah,
              isHalf: Math.random() > 0.5,
              errors: manzilErrors,
              quality: manzilQuality,
            },
          });
        }
      }

      diaryCount++;
    }
  }
  console.log(`   ✅ ${diaryCount} diary entries created`);

  // ── 9. CREATE EXAMS + RESULTS ──────────────────────────────────
  console.log("\n📝 Creating exams and results...");

  // Exam 1: Past exam (completed) - 30 days ago
  const exam1Date = addDays(today, -30);
  const exam1 = await prisma.exam.create({
    data: {
      madrasaId,
      title: "ماہانہ امتحان - ربیع الاول",
      date: exam1Date,
      totalMarks: 100,
      isActive: false,
    },
  });

  for (const cls of createdClasses) {
    await prisma.examClass.create({ data: { examId: exam1.id, classId: cls.id } });
  }

  // Exam categories
  const exam1Categories = [];
  const categoryDefs = [
    { name: "سبق (نئی سورت)", totalMarks: 30 },
    { name: "سبقی (پچھلا مراجعہ)", totalMarks: 25 },
    { name: "منزل", totalMarks: 25 },
    { name: "تجوید", totalMarks: 20 },
  ];
  for (const cat of categoryDefs) {
    const examCat = await prisma.examCategory.create({
      data: { examId: exam1.id, name: cat.name, totalMarks: cat.totalMarks },
    });
    exam1Categories.push(examCat);
  }

  // Results for exam 1
  let resultCount = 0;
  for (const student of createdStudents) {
    // 85% took the exam
    if (Math.random() > 0.85) continue;

    // Score based on quality base
    const baseScore = student.qualityBase * 60 + 30; // 30-90 range
    const totalObtained = Math.min(100, Math.max(20, Math.round(baseScore + randomInt(-10, 10))));

    const result = await prisma.result.create({
      data: {
        examId: exam1.id,
        studentId: student.id,
        totalObtained,
        examinerNote: totalObtained >= 80 ? "بہترین کارکردگی" :
                      totalObtained >= 60 ? "اطمینان بخش" :
                      totalObtained >= 40 ? "زائد مشق درکار" :
                      "خصوصی توجہ درکار",
      },
    });

    // Marks per category
    for (const cat of exam1Categories) {
      const ratio = totalObtained / 100;
      const catObtained = Math.min(cat.totalMarks, Math.max(0,
        Math.round(cat.totalMarks * ratio + randomInt(-3, 3))
      ));
      await prisma.resultMark.create({
        data: {
          resultId: result.id,
          categoryId: cat.id,
          obtained: catObtained,
        },
      });
    }
    resultCount++;
  }
  console.log(`   ✅ Exam 1: "ماہانہ امتحان - ربیع الاول" (${resultCount} results)`);

  // Exam 2: Recent exam (completed) - 7 days ago
  const exam2Date = addDays(today, -7);
  const exam2 = await prisma.exam.create({
    data: {
      madrasaId,
      title: "ماہانہ امتحان - ربیع الثانی",
      date: exam2Date,
      totalMarks: 100,
      isActive: false,
    },
  });

  for (const cls of createdClasses) {
    await prisma.examClass.create({ data: { examId: exam2.id, classId: cls.id } });
  }

  const exam2Categories = [];
  for (const cat of categoryDefs) {
    const examCat = await prisma.examCategory.create({
      data: { examId: exam2.id, name: cat.name, totalMarks: cat.totalMarks },
    });
    exam2Categories.push(examCat);
  }

  let resultCount2 = 0;
  for (const student of createdStudents) {
    if (Math.random() > 0.90) continue;

    const baseScore = student.qualityBase * 65 + 25;
    const totalObtained = Math.min(100, Math.max(15, Math.round(baseScore + randomInt(-12, 12))));

    const result = await prisma.result.create({
      data: {
        examId: exam2.id,
        studentId: student.id,
        totalObtained,
        examinerNote: totalObtained >= 80 ? "بہترین کارکردگی" :
                      totalObtained >= 60 ? "اطمینان بخش" :
                      totalObtained >= 40 ? "زائد مشق درکار" :
                      "خصوصی توجہ درکار",
      },
    });

    for (const cat of exam2Categories) {
      const ratio = totalObtained / 100;
      const catObtained = Math.min(cat.totalMarks, Math.max(0,
        Math.round(cat.totalMarks * ratio + randomInt(-3, 3))
      ));
      await prisma.resultMark.create({
        data: {
          resultId: result.id,
          categoryId: cat.id,
          obtained: catObtained,
        },
      });
    }
    resultCount2++;
  }
  console.log(`   ✅ Exam 2: "ماہانہ امتحان - ربیع الثانی" (${resultCount2} results)`);

  // Exam 3: Upcoming exam - 10 days from now
  const exam3Date = addDays(today, 10);
  const exam3 = await prisma.exam.create({
    data: {
      madrasaId,
      title: "ماہانہ امتحان - جمادی الاول",
      date: exam3Date,
      totalMarks: 100,
      isActive: true,
    },
  });

  for (const cls of createdClasses) {
    await prisma.examClass.create({ data: { examId: exam3.id, classId: cls.id } });
  }
  for (const cat of categoryDefs) {
    await prisma.examCategory.create({
      data: { examId: exam3.id, name: cat.name, totalMarks: cat.totalMarks },
    });
  }
  console.log(`   ✅ Exam 3: "ماہانہ امتحان - جمادی الاول" (upcoming, active)`);

  // ── 10. CREATE HOLIDAYS ────────────────────────────────────────
  console.log("\n🏖️ Creating holidays...");

  // Past holiday - 45 days ago
  await prisma.holiday.create({
    data: {
      madrasaId,
      title: "شبِ قدر اور عید الفطر کی تعطیلات",
      fromDate: addDays(today, -50),
      toDate: addDays(today, -45),
    },
  });

  // Past holiday - 20 days ago
  await prisma.holiday.create({
    data: {
      madrasaId,
      title: "یومِ شہادتِ عمرؓ",
      fromDate: addDays(today, -22),
      toDate: addDays(today, -20),
    },
  });

  // Upcoming holiday - 15 days from now
  await prisma.holiday.create({
    data: {
      madrasaId,
      title: "یومِ شہادتِ امام حسین ؓ کی تعطیلات",
      fromDate: addDays(today, 15),
      toDate: addDays(today, 20),
    },
  });

  // Far future holiday
  await prisma.holiday.create({
    data: {
      madrasaId,
      title: "یومِ میلادالنبی ﷺ",
      fromDate: addDays(today, 50),
      toDate: addDays(today, 52),
    },
  });
  console.log("   ✅ 4 holidays created (2 past, 1 upcoming, 1 future)");

  // ── 11. CREATE ANNOUNCEMENTS ───────────────────────────────────
  console.log("\n📢 Creating announcements...");

  // Past announcement
  await prisma.announcement.create({
    data: {
      madrasaId,
      title: "ماہانہ امتحان کا اعلان",
      content: "اگلے ہفتے ماہانہ امتحان منعقد ہوگا۔ تمام طلباء کو تیاری کرنی ہوگی۔ تجوید اور حفظ دونوں کا امتحان ہوگا۔",
      targetRole: "PARENT",
      targetType: "GROUP",
      createdBy: nazimId,
      isActive: true,
      createdAt: addDays(today, -25),
    },
  });

  // Active announcement
  await prisma.announcement.create({
    data: {
      madrasaId,
      title: "نئے وقت کا اعلان",
      content: "مدرسے کا نیا وقت صبح 7 بجے سے 12 بجے تک مقرر کیا گیا ہے۔ براہ کرم اپنے بچوں کو وقت پر بھیجیں۔",
      targetRole: "PARENT",
      targetType: "GROUP",
      createdBy: nazimId,
      isActive: true,
      createdAt: addDays(today, -5),
    },
  });

  // Teacher-specific announcement
  await prisma.announcement.create({
    data: {
      madrasaId,
      title: "اساتذہ کی میٹنگ",
      content: "کل شام 4 بجے اساتذہ کی میٹنگ ہوگی۔ تمام اساتذہ کو ضرور شرکت کرنی ہے۔ ایجنڈا: امتحانات کی تیاری اور طلباء کی کارکردگی کا جائزہ۔",
      targetRole: "USTAD",
      targetType: "GROUP",
      createdBy: nazimId,
      isActive: true,
      createdAt: addDays(today, -2),
    },
  });

  // Expiring announcement
  await prisma.announcement.create({
    data: {
      madrasaId,
      title: "تعطیلات کا اعلان",
      content: "آنے والے ہفتے 5 دن کی تعطیلات ہوں گی۔ مفصل شیڈول جلد بھیج دیا جائے گا۔",
      targetRole: "PARENT",
      targetType: "GROUP",
      createdBy: nazimId,
      isActive: true,
      expiryDate: addDays(today, 10),
      createdAt: addDays(today, -1),
    },
  });
  console.log("   ✅ 4 announcements created");

  // ── 12. CREATE BACKUP RECORDS ──────────────────────────────────
  console.log("\n💾 Creating backup records...");

  // Manual backup - today
  await prisma.backup.create({
    data: { madrasaId, type: "MANUAL", createdAt: today },
  });

  // Auto backups - weekly
  for (let i = 1; i <= 8; i++) {
    await prisma.backup.create({
      data: {
        madrasaId,
        type: "AUTO",
        fileRef: `backup_${madrasaId.slice(-4)}_${addDays(today, -i * 7).toISOString().split("T")[0]}.db`,
        createdAt: addDays(today, -i * 7),
      },
    });
  }
  console.log("   ✅ 9 backup records created (1 manual + 8 auto)");

  // ── 13. ENSURE PREMIUM SUBSCRIPTION ────────────────────────────
  console.log("\n⭐ Ensuring premium subscription...");
  const existingSub = await prisma.subscription.findFirst({
    where: { madrasaId, status: "ACTIVE" },
  });
  if (!existingSub) {
    await prisma.subscription.create({
      data: {
        madrasaId,
        plan: "PREMIUM",
        status: "ACTIVE",
        startDate: new Date("2024-01-01"),
        endDate: new Date("2030-12-31"),
        amount: 5000,
        paymentMethod: "CASH",
      },
    });
    console.log("   ✅ PREMIUM subscription created");
  } else if (existingSub.plan !== "PREMIUM") {
    await prisma.subscription.update({
      where: { id: existingSub.id },
      data: { plan: "PREMIUM", endDate: new Date("2030-12-31") },
    });
    console.log("   ✅ Subscription upgraded to PREMIUM");
  } else {
    console.log("   ✅ PREMIUM subscription already active");
  }

  // ── SUMMARY ────────────────────────────────────────────────────
  console.log("\n════════════════════════════════════════════════════════");
  console.log("🎉 Comprehensive test data seed complete!\n");

  const finalCounts = {
    classes: await prisma.class.count({ where: { madrasaId } }),
    students: await prisma.student.count({ where: { madrasaId } }),
    teachers: await prisma.user.count({ where: { madrasaId, role: "USTAD" } }),
    parents: await prisma.user.count({ where: { madrasaId, role: "PARENT" } }),
    attendance: await prisma.attendance.count({ where: { student: { madrasaId } } }),
    diaries: await prisma.diary.count({ where: { class: { madrasaId } } }),
    manzilEntries: await prisma.manzilEntry.count({ where: { diary: { class: { madrasaId } } } }),
    exams: await prisma.exam.count({ where: { madrasaId } }),
    results: await prisma.result.count({ where: { exam: { madrasaId } } }),
    holidays: await prisma.holiday.count({ where: { madrasaId } }),
    announcements: await prisma.announcement.count({ where: { madrasaId } }),
    backups: await prisma.backup.count({ where: { madrasaId } }),
  };

  console.log("   📊 Data Summary:");
  console.log("   ┌──────────────────────────────────────┐");
  console.log(`   │  Madrasa:    ٹیسٹ مدرسہ              │`);
  console.log(`   │  Classes:    ${String(finalCounts.classes).padEnd(24)}│`);
  console.log(`   │  Students:   ${String(finalCounts.students).padEnd(24)}│`);
  console.log(`   │  Teachers:   ${String(finalCounts.teachers).padEnd(24)}│`);
  console.log(`   │  Parents:    ${String(finalCounts.parents).padEnd(24)}│`);
  console.log(`   │  Attendance: ${String(finalCounts.attendance).padEnd(24)}│`);
  console.log(`   │  Diaries:    ${String(finalCounts.diaries).padEnd(24)}│`);
  console.log(`   │  Manzil:     ${String(finalCounts.manzilEntries).padEnd(24)}│`);
  console.log(`   │  Exams:      ${String(finalCounts.exams).padEnd(24)}│`);
  console.log(`   │  Results:    ${String(finalCounts.results).padEnd(24)}│`);
  console.log(`   │  Holidays:   ${String(finalCounts.holidays).padEnd(24)}│`);
  console.log(`   │  Announce:   ${String(finalCounts.announcements).padEnd(24)}│`);
  console.log(`   │  Backups:    ${String(finalCounts.backups).padEnd(24)}│`);
  console.log("   └──────────────────────────────────────┘");
  console.log("");

  console.log("   🔑 Login Credentials:");
  console.log("   ┌──────────────────────────────────────┐");
  console.log("   │  Institution: testmadrasa / 1234     │");
  console.log("   │  Nazim:       testnazim / test1234   │");
  console.log("   │  Teachers:    ustad_test_1..4 / teacher123 │");
  console.log("   │  Parents:     parent_xxxxxx / parent123   │");
  console.log("   └──────────────────────────────────────┘");
  console.log("");
}

main()
  .catch((e) => {
    console.error("❌ Seed failed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
