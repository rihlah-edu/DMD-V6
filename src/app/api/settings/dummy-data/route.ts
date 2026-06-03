import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";
import { generateRollNumber } from "@/lib/roll-number";
import bcrypt from "bcryptjs";

// ─── Comprehensive Urdu names for realistic dummy data ─────────
const URDU_MALE_NAMES = [
  "محمد احمد", "عبداللہ", "عبدالرحمن", "محمد عمر", "علی حسن",
  "ابراہیم", "یوسف", "بلال", "حامد", "زین",
  "طارق", "خالد", "سلیمان", "یحییٰ", "معاذ",
  "سعد", "فہد", "نوید", "وسیم", "شعیب",
  "آصف", "جاوید", "رفیق", "وحید", "نذیر",
  "عمران", "زاہد", "مختار", "راشد", "شاہد",
  "فاروق", "طارق محمود", "عادل", "حمزہ", "ہارون",
  "قاسم", "نصرت", "مشکوت", "سمیع", "امجد",
  "تنویر", "وہاب", "عابد", "نواف", "سلمان",
  "شمال", "رضوان", "امان", "شاداب", "ثابت",
  "عثمان", "حاتم", "مجیب", "کریم بخش", "دانش",
  "منیر", "انور", "بشر", "سلیم", "مسرت",
  "عرفان", "شکیل", "طارق حسین", "جاوید اقبال", "نذیر احمد",
  "پیر بخش", "گلاب", "حیات", "سعید", "طارق علی",
  "محمد ولی", "زکریا", "ایوب", "الٰہی", "محبوب",
];

const URDU_FATHER_NAMES = [
  "محمد اشرف", "غلام رسول", "محمد نواز", "عبدالستار", "محمد رمضان",
  "غلام احمد", "محمد اکرم", "عبدالقادر", "محمد یعقوب", "حاجی محمد",
  "مولا بخش", "الٰہی بخش", "محمد شریف", "غلام محمد", "عبدالحمید",
  "محمد افضل", "حافظ غلام", "محمد اسلم", "عبدالرشید", "ممتاز حسین",
  "محمد الطاف", "غلام علی", "محمد وسیم", "عبدالغفور", "محمد طاہر",
  "نبی بخش", "محمد حنیف", "فضل الٰہی", "محمد صادق", "عبدالرحیم",
  "محمد رفیق", "غلام نبی", "محمد شاہد", "عبدالکریم", "محمد سلیم",
  "خادم حسین", "محمد جمیل", "رحمت الٰہی", "محمد عمران", "عبداللطیف",
  "محمد وقار", "غلام حسین", "محمد نذیر", "عبدالمجید", "محمد فیض",
  "حکیم بخش", "محمد وارث", "فضل محمد", "محمد جاوید", "عبدالوحید",
  "محمد منظور", "غلام فرید", "محمد امین", "عبدالستار", "محمد خلیل",
  "میر بخش", "محمد اظہر", "صاحب خان", "محمد سعید", "عبداللطیف",
  "محمد شفیق", "غلام سرور", "محمد ندیم", "عبدالرحمان", "محمد طارق",
  "جاوید حسین", "محمد زاہد", "نور محمد", "محمد قاسم", "عبدالباسط",
];

const URDU_TEACHER_NAMES = [
  "قاری محمد فیض", "حافظ عبدالرشید", "قاری عمران حسین",
  "حافظ مقبول احمد", "قاری طاہر محمود",
  "حافظ سعید احمد", "قاری عبدالحمید", "حافظ شمشاد حسین",
];

const URDU_CLASS_NAMES = [
  "حفظ اول", "حفظ دوم", "حفظ سوم", "ناظرہ اول", "ناظرہ دوم",
];

const URDU_ADDRESSES = [
  "محلہ عباسیہ، لاہور", "محلہ چوہدریاں، فیصل آباد", "ریلوے کالونی، ملتان",
  "محلہ حیدرآباد، کراچی", "کینٹونمنٹ، راولپنڈی", "محلہ صدیقیہ، پشاور",
  "گلبرگ، لاہور", "ماڈل ٹاؤن، گوجرانوالہ", "Civil Lines, ملتان",
  "محلہ رحمانیہ، سیالکوٹ", "واٹر ورکس کالونی، لاہور", "پیپلز کالونی، فیصل آباد",
  "محلہ داؤدیہ، کراچی", "ایف سی ایریا، پشاور", "محلہ گارڈن ٹاؤن، لاہور",
];

const SABAQ_QUALITIES = ["AALA", "BEHTER", "KAMZOR"];

const URDU_NOTES = [
  "اچھا کام", "مشق ضروری ہے", "بہتر ہو رہا ہے", "توجہ درکار",
  "غلطیاں کم ہو رہی ہیں", "بہت اچھا حافظہ ہے", "وقت پر سبق یاد نہیں ہوتا",
  "مشق کروائیں", "پھر سنائیں", "حوالہ دیں", "تجوید بہتر ہو گی",
  "نظم کے ساتھ پڑھیں", "دہرائیں", "گھر پر مشق کریں",
];

// Surah IDs appropriate for each class level
// حفظ اول: Al-Baqarah onwards (starting hifz)
// حفظ دوم: An-Nisa to Al-An'am (mid hifz)
// حفظ سوم: Al-A'raf to At-Tawbah (advanced hifz)
// ناظرہ اول: Juz 30 surahs (basic nazira)
// ناظرہ دوم: Juz 1-5 surahs (intermediate nazira)
const CLASS_SURAHS: Record<number, number[]> = {
  0: [2, 3, 4],           // حفظ اول: Al-Baqarah, Aal-e-Imran, An-Nisa
  1: [4, 5, 6],           // حفظ دوم: An-Nisa, Al-Ma'idah, Al-An'am
  2: [7, 8, 9],           // حفظ سوم: Al-A'raf, Al-Anfal, At-Tawbah
  3: [78, 80, 82, 84, 86, 87, 88, 90, 92, 94, 96, 98, 100, 102, 104, 106, 108, 110, 112, 114], // ناظرہ اول: Juz 30
  4: [2, 3, 36, 56, 67],  // ناظرہ دوم: Mixed
};

// Parah IDs for manzil - start with easier ones
const MANZIL_PARAHS = [1, 2, 3, 5, 7, 10, 13, 15, 20, 25, 27, 30];

function randomFrom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function randomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

// Weighted random quality - mostly AALA and BEHTER, some KAMZOR
function randomQuality(): string {
  const r = Math.random();
  if (r < 0.45) return "AALA";
  if (r < 0.80) return "BEHTER";
  return "KAMZOR";
}

// POST /api/settings/dummy-data - Generate dummy data for testing
export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "غیر مجاز" }, { status: 401 });
    }

    const madrasaId = user.madrasaId;
    if (!madrasaId) {
      return NextResponse.json({ error: "مدرسہ نہیں ملا" }, { status: 404 });
    }

    // Only NAZIM or ADMIN can generate dummy data
    if (user.role !== "NAZIM" && user.role !== "ADMIN") {
      return NextResponse.json({ error: "صرف ناظم یا ایڈمن ڈمی ڈیٹا بنا سکتا ہے" }, { status: 403 });
    }

    const body = await req.json();
    const { action } = body;

    if (action === "CLEAR") {
      // Clear all data for this madrasa
      const madrasa = await db.madrasa.findUnique({
        where: { id: madrasaId },
        include: { _count: { select: { classes: true, students: true } } },
      });

      if (!madrasa) {
        return NextResponse.json({ error: "مدرسہ نہیں ملا" }, { status: 404 });
      }

      // Delete in correct order (attendance, diary, results, exam, students, classes, teachers)
      const classes = await db.class.findMany({
        where: { madrasaId },
        select: { id: true },
      });
      const classIds = classes.map((c) => c.id);

      const students = await db.student.findMany({
        where: { madrasaId },
        select: { id: true },
      });
      const studentIds = students.map((s) => s.id);

      const exams = await db.exam.findMany({
        where: { madrasaId },
        select: { id: true },
      });
      const examIds = exams.map((e) => e.id);

      // Delete results
      if (examIds.length > 0) {
        await db.resultMark.deleteMany({
          where: { result: { examId: { in: examIds } } },
        });
        await db.result.deleteMany({
          where: { examId: { in: examIds } },
        });
      }

      // Delete examiners
      if (examIds.length > 0) {
        await db.examinerClass.deleteMany({
          where: { examiner: { examId: { in: examIds } } },
        });
        await db.examiner.deleteMany({
          where: { examId: { in: examIds } },
        });
        await db.examCategory.deleteMany({
          where: { examId: { in: examIds } },
        });
        await db.examClass.deleteMany({
          where: { examId: { in: examIds } },
        });
        await db.exam.deleteMany({
          where: { madrasaId },
        });
      }

      // Delete attendance and diary
      if (studentIds.length > 0) {
        await db.attendance.deleteMany({
          where: { studentId: { in: studentIds } },
        });
        const diaries = await db.diary.findMany({
          where: { classId: { in: classIds } },
          select: { id: true },
        });
        const diaryIds = diaries.map((d) => d.id);
        if (diaryIds.length > 0) {
          await db.manzilEntry.deleteMany({
            where: { diaryId: { in: diaryIds } },
          });
          await db.diary.deleteMany({
            where: { id: { in: diaryIds } },
          });
        }
      }

      // Delete class history, parent-student links
      if (studentIds.length > 0) {
        await db.classHistory.deleteMany({
          where: { studentId: { in: studentIds } },
        });
        await db.parentStudent.deleteMany({
          where: { studentId: { in: studentIds } },
        });
        await db.student.deleteMany({
          where: { madrasaId },
        });
      }

      // Delete class-teacher assignments
      if (classIds.length > 0) {
        await db.classTeacher.deleteMany({
          where: { classId: { in: classIds } },
        });
        await db.class.deleteMany({
          where: { madrasaId },
        });
      }

      // Delete teachers (users with USTAD role in this madrasa)
      await db.classTeacher.deleteMany({
        where: { teacher: { madrasaId } },
      });
      await db.user.deleteMany({
        where: { madrasaId, role: "USTAD" },
      });

      // Delete holidays
      await db.holiday.deleteMany({
        where: { madrasaId },
      });

      // Delete backups
      await db.backup.deleteMany({
        where: { madrasaId },
      });

      return NextResponse.json({
        message: "تمام ڈیٹا حذف ہو گیا",
        cleared: true,
      });
    }

    // ── GENERATE DUMMY DATA ──

    // Check if madrasa already has data
    const existingClasses = await db.class.count({ where: { madrasaId } });
    const existingStudents = await db.student.count({ where: { madrasaId } });

    if (existingClasses > 0 || existingStudents > 0) {
      return NextResponse.json({
        error: "مدرسے میں پہلے سے ڈیٹا موجود ہے۔ پہلے موجودہ ڈیٹا صاف کریں۔",
      }, { status: 400 });
    }

    const madrasa = await db.madrasa.findUnique({ where: { id: madrasaId } });
    if (!madrasa) {
      return NextResponse.json({ error: "مدرسہ نہیں ملا" }, { status: 404 });
    }

    // ══════════════════════════════════════════════════════════════
    // 1. CREATE 5 CLASSES
    // ══════════════════════════════════════════════════════════════
    const createdClasses = [];
    for (const name of URDU_CLASS_NAMES) {
      const cls = await db.class.create({
        data: { name, madrasaId },
      });
      createdClasses.push(cls);
    }

    // ══════════════════════════════════════════════════════════════
    // 2. CREATE 5 TEACHERS (one primary per class)
    // ══════════════════════════════════════════════════════════════
    const teacherNames = URDU_TEACHER_NAMES.slice(0, 5);
    const createdTeachers = [];
    for (let i = 0; i < teacherNames.length; i++) {
      const username = `ustad_${madrasaId.slice(-4)}_${i + 1}`;
      const existingUser = await db.user.findUnique({ where: { username } });
      const uniqueUsername = existingUser ? `ustad_${Date.now()}_${i}` : username;

      const teacher = await db.user.create({
        data: {
          name: teacherNames[i],
          username: uniqueUsername,
          phone: `030${randomInt(0, 9)}${randomInt(1000000, 9999999)}`,
          password: await bcrypt.hash("teacher123", 10),
          plainPassword: "teacher123",
          role: "USTAD",
          status: "APPROVED",
          madrasaId,
        },
      });
      createdTeachers.push(teacher);
    }

    // ══════════════════════════════════════════════════════════════
    // 3. ASSIGN TEACHERS TO CLASSES
    // Each teacher is primary for their class, some share
    // ══════════════════════════════════════════════════════════════
    for (let i = 0; i < createdTeachers.length; i++) {
      // Primary class
      await db.classTeacher.create({
        data: {
          classId: createdClasses[i].id,
          teacherId: createdTeachers[i].id,
        },
      });
      // Also assign to adjacent class (overlap)
      if (i < createdClasses.length - 1) {
        await db.classTeacher.create({
          data: {
            classId: createdClasses[(i + 2) % createdClasses.length].id,
            teacherId: createdTeachers[i].id,
          },
        });
      }
    }

    // ══════════════════════════════════════════════════════════════
    // 4. CREATE 15 STUDENTS PER CLASS (75 total) with unique names
    // ══════════════════════════════════════════════════════════════
    const createdStudents: any[] = [];
    const usedNames = new Set<string>();

    // Shuffle and pick unique names for all students
    const shuffledNames = [...URDU_MALE_NAMES].sort(() => Math.random() - 0.5);
    const shuffledFatherNames = [...URDU_FATHER_NAMES].sort(() => Math.random() - 0.5);

    for (let classIdx = 0; classIdx < createdClasses.length; classIdx++) {
      const cls = createdClasses[classIdx];

      for (let i = 0; i < 15; i++) {
        const globalIdx = classIdx * 15 + i;

        // Pick unique student name
        let studentName = shuffledNames[globalIdx % shuffledNames.length];
        // If duplicate, append a number
        if (usedNames.has(studentName)) {
          studentName = `${studentName} ${globalIdx + 1}`;
        }
        usedNames.add(studentName);

        const fatherName = shuffledFatherNames[(globalIdx + 7) % shuffledFatherNames.length]; // Offset to avoid same combos

        // Age-appropriate DOB: younger for beginning classes
        const dobYearRange = classIdx < 3
          ? [2009, 2015] // حفظ classes: 9-15 years
          : [2007, 2013]; // ناظرہ classes: 11-17 years
        const dob = new Date(
          randomInt(dobYearRange[0], dobYearRange[1]),
          randomInt(0, 11),
          randomInt(1, 28)
        );

        // Admission date - spread across years
        const admissionYear = randomInt(2021, 2024);

        // Auto-generate unique roll number
        const rollNumber = await generateRollNumber(madrasaId);

        const student = await db.student.create({
          data: {
            name: studentName,
            fatherName,
            dateOfBirth: dob,
            admissionDate: new Date(admissionYear, randomInt(0, 11), randomInt(1, 28)),
            fatherWhatsapp: `923${randomInt(1000000, 9999999)}`,
            homeAddress: randomFrom(URDU_ADDRESSES),
            rollNumber,
            currentClassId: cls.id,
            madrasaId,
            isActive: true,
          },
        });
        createdStudents.push({ ...student, classId: cls.id, classIdx });

        // Create class history
        await db.classHistory.create({
          data: {
            studentId: student.id,
            classId: cls.id,
            fromDate: student.admissionDate,
          },
        });
      }
    }

    // ══════════════════════════════════════════════════════════════
    // 5. CREATE PARENT ACCOUNTS (for ~20 students)
    // ══════════════════════════════════════════════════════════════
    const parentCount = Math.min(20, createdStudents.length);
    for (let i = 0; i < parentCount; i++) {
      const student = createdStudents[i];
      const parentUsername = `parent_${student.rollNumber}`;
      const existingParent = await db.user.findUnique({ where: { username: parentUsername } });

      if (!existingParent) {
        const parentUser = await db.user.create({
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

        await db.parentStudent.create({
          data: {
            parentId: parentUser.id,
            studentId: student.id,
          },
        });
      }
    }

    // ══════════════════════════════════════════════════════════════
    // 6. CREATE ATTENDANCE for last 14 days
    // ══════════════════════════════════════════════════════════════
    const today = new Date();
    for (let dayOffset = 0; dayOffset < 14; dayOffset++) {
      const date = new Date(today);
      date.setDate(date.getDate() - dayOffset);
      // Skip if Friday (weekly holiday)
      if (date.getDay() === 5) continue;

      const dateStr = date.toISOString().split("T")[0];

      for (const student of createdStudents) {
        // Vary attendance rate by student - some regular, some irregular
        const isPresent = Math.random() > 0.12; // 88% attendance rate
        const isLeave = !isPresent && Math.random() > 0.4;

        await db.attendance.create({
          data: {
            studentId: student.id,
            date: dateStr,
            status: isPresent ? "PRESENT" : isLeave ? "LEAVE" : "ABSENT",
            markedBy: user.id,
            classId: student.classId,
          },
        });
      }
    }

    // ══════════════════════════════════════════════════════════════
    // 7. CREATE DETAILED DIARY ENTRIES for last 10 days
    // ══════════════════════════════════════════════════════════════
    const surahs = await db.surah.findMany({ select: { id: true, totalAyat: true, nameUrdu: true } });
    const parahs = await db.parah.findMany({ select: { id: true, name: true } });
    const surahMap = new Map(surahs.map((s) => [s.id, s]));

    // Get teacher-class mappings
    const classTeachers = await db.classTeacher.findMany({
      where: { classId: { in: createdClasses.map((c) => c.id) } },
    });

    // Build a map of classId -> teacherId
    const classTeacherMap = new Map<string, string>();
    for (const ct of classTeachers) {
      if (!classTeacherMap.has(ct.classId)) {
        classTeacherMap.set(ct.classId, ct.teacherId);
      }
    }

    // Track each student's current surah/ayat progress across days
    const studentProgress = new Map<string, { surahId: number; ayatFrom: number; ayatTo: number }>();

    for (let dayOffset = 0; dayOffset < 10; dayOffset++) {
      const date = new Date(today);
      date.setDate(date.getDate() - dayOffset);
      if (date.getDay() === 5) continue; // Skip Friday

      const dateStr = date.toISOString().split("T")[0];

      for (const student of createdStudents) {
        // Find a teacher for this student's class
        const teacherId = classTeacherMap.get(student.classId);
        if (!teacherId) continue;

        // Determine surah based on class level
        const classSurahs = CLASS_SURAHS[student.classIdx] || [2, 3];
        const sabaqSurahId = randomFrom(classSurahs);
        const surah = surahMap.get(sabaqSurahId);

        // Get previous progress or start fresh
        const prevProgress = studentProgress.get(student.id);
        let ayatFrom: number;
        let ayatTo: number;

        if (prevProgress && prevProgress.surahId === sabaqSurahId) {
          // Continue from where we left off
          ayatFrom = prevProgress.ayatTo + 1;
          const maxAyat = surah?.totalAyat || 286;
          if (ayatFrom > maxAyat) {
            // Move to beginning of surah
            ayatFrom = randomInt(1, 10);
          }
        } else {
          ayatFrom = randomInt(1, Math.max(1, (surah?.totalAyat || 286) - 10));
        }

        // New lesson is typically 3-8 ayat
        const lessonLength = randomInt(3, 8);
        ayatTo = Math.min(surah?.totalAyat || 286, ayatFrom + lessonLength - 1);

        // Update progress
        studentProgress.set(student.id, { surahId: sabaqSurahId, ayatFrom, ayatTo });

        // Quality varies - some students consistently good, some weak
        const studentQualityBase = Math.random();
        let sabaqQuality: string;
        if (studentQualityBase < 0.4) sabaqQuality = "AALA";
        else if (studentQualityBase < 0.75) sabaqQuality = "BEHTER";
        else sabaqQuality = "KAMZOR";

        // Errors correlate with quality
        const sabaqErrors = sabaqQuality === "AALA" ? randomInt(0, 1) :
                           sabaqQuality === "BEHTER" ? randomInt(0, 3) :
                           randomInt(2, 6);

        // Sabqi - 75% of students have sabqi delivered
        const sabqiDelivered = Math.random() > 0.25;
        const sabqiQuality = sabqiDelivered ? randomQuality() : null;
        const sabqiErrors = sabqiDelivered ?
          (sabqiQuality === "AALA" ? randomInt(0, 1) :
           sabqiQuality === "BEHTER" ? randomInt(0, 3) :
           randomInt(2, 5)) : 0;

        // Note - 30% chance of note
        const note = Math.random() > 0.7 ? randomFrom(URDU_NOTES) : null;

        const diary = await db.diary.create({
          data: {
            studentId: student.id,
            date: dateStr,
            ustadId: teacherId,
            classId: student.classId,
            // Sabaq
            sabaqSurahId,
            sabaqAyatFrom: ayatFrom,
            sabaqAyatTo: ayatTo,
            sabaqErrors,
            sabaqQuality,
            // Sabqi
            sabqiDelivered,
            sabqiErrors,
            sabqiQuality,
            // Note
            note,
            isHoliday: false,
          },
        });

        // Manzil - 60% of students have manzil
        const hasManzil = Math.random() > 0.4;
        if (hasManzil) {
          // Some students have 1 manzil entry, some have 2
          const manzilCount = Math.random() > 0.6 ? 2 : 1;

          for (let mIdx = 0; mIdx < manzilCount; mIdx++) {
            const manzilParah = randomFrom(MANZIL_PARAHS);
            const manzilQuality = randomQuality();
            const manzilErrors = manzilQuality === "AALA" ? randomInt(0, 2) :
                                manzilQuality === "BEHTER" ? randomInt(1, 4) :
                                randomInt(3, 7);

            await db.manzilEntry.create({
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
      }
    }

    // ══════════════════════════════════════════════════════════════
    // 8. CREATE SAMPLE EXAMS
    // ══════════════════════════════════════════════════════════════

    // Past exam (completed)
    const pastExamDate = new Date(today);
    pastExamDate.setDate(pastExamDate.getDate() - 14);

    const pastExam = await db.exam.create({
      data: {
        madrasaId,
        title: "ماہانہ امتحان - محرم الحرام",
        date: pastExamDate,
        totalMarks: 100,
        isActive: false, // completed
      },
    });

    // Add exam classes (all classes)
    for (const cls of createdClasses) {
      await db.examClass.create({
        data: { examId: pastExam.id, classId: cls.id },
      });
    }

    // Add exam categories
    const categories = [
      { name: "سبق (نئی سورت)", totalMarks: 30 },
      { name: "سبقی (پچھلا مراجعہ)", totalMarks: 25 },
      { name: "منزل", totalMarks: 25 },
      { name: "تجوید", totalMarks: 20 },
    ];

    const createdCategories = [];
    for (const cat of categories) {
      const examCat = await db.examCategory.create({
        data: {
          examId: pastExam.id,
          name: cat.name,
          totalMarks: cat.totalMarks,
        },
      });
      createdCategories.push(examCat);
    }

    // Add results for some students in the past exam
    for (const student of createdStudents) {
      // Only 80% took the exam
      if (Math.random() > 0.8) continue;

      const totalObtained = randomInt(35, 95);
      const result = await db.result.create({
        data: {
          examId: pastExam.id,
          studentId: student.id,
          totalObtained,
          examinerNote: totalObtained > 80 ? "بہترین کارکردگی" :
                       totalObtained > 50 ? "اطمینان بخش" :
                       "زائد مشق درکار",
        },
      });

      // Add marks per category
      for (const cat of createdCategories) {
        const obtained = Math.min(cat.totalMarks, randomInt(Math.floor(cat.totalMarks * 0.3), cat.totalMarks));
        await db.resultMark.create({
          data: {
            resultId: result.id,
            categoryId: cat.id,
            obtained,
          },
        });
      }
    }

    // Upcoming exam
    const upcomingExamDate = new Date(today);
    upcomingExamDate.setDate(upcomingExamDate.getDate() + 10);

    const upcomingExam = await db.exam.create({
      data: {
        madrasaId,
        title: "ماہانہ امتحان - صفر المظفر",
        date: upcomingExamDate,
        totalMarks: 100,
        isActive: true,
      },
    });

    for (const cls of createdClasses) {
      await db.examClass.create({
        data: { examId: upcomingExam.id, classId: cls.id },
      });
    }

    for (const cat of categories) {
      await db.examCategory.create({
        data: {
          examId: upcomingExam.id,
          name: cat.name,
          totalMarks: cat.totalMarks,
        },
      });
    }

    // ══════════════════════════════════════════════════════════════
    // 9. CREATE HOLIDAYS
    // ══════════════════════════════════════════════════════════════

    // Past holiday
    const pastHolidayStart = new Date(today);
    pastHolidayStart.setDate(pastHolidayStart.getDate() - 30);
    const pastHolidayEnd = new Date(pastHolidayStart);
    pastHolidayEnd.setDate(pastHolidayEnd.getDate() + 3);

    await db.holiday.create({
      data: {
        madrasaId,
        title: "شبِ قدر اور عید الفطر کی تعطیلات",
        fromDate: pastHolidayStart,
        toDate: pastHolidayEnd,
      },
    });

    // Upcoming holiday
    const upcomingHolidayStart = new Date(today);
    upcomingHolidayStart.setDate(upcomingHolidayStart.getDate() + 14);
    const upcomingHolidayEnd = new Date(upcomingHolidayStart);
    upcomingHolidayEnd.setDate(upcomingHolidayEnd.getDate() + 5);

    await db.holiday.create({
      data: {
        madrasaId,
        title: "یومِ شہادتِ امام حسین ؓ کی تعطیلات",
        fromDate: upcomingHolidayStart,
        toDate: upcomingHolidayEnd,
      },
    });

    // Another holiday
    const holiday3Start = new Date(today);
    holiday3Start.setDate(holiday3Start.getDate() + 45);
    const holiday3End = new Date(holiday3Start);
    holiday3End.setDate(holiday3End.getDate() + 2);

    await db.holiday.create({
      data: {
        madrasaId,
        title: "یومِ میلادالنبی ﷺ",
        fromDate: holiday3Start,
        toDate: holiday3End,
      },
    });

    // ══════════════════════════════════════════════════════════════
    // 10. CREATE BACKUP RECORD
    // ══════════════════════════════════════════════════════════════
    await db.backup.create({
      data: {
        madrasaId,
        type: "MANUAL",
        fileRef: null,
      },
    });

    // Auto backup record
    const autoBackupDate = new Date(today);
    autoBackupDate.setDate(autoBackupDate.getDate() - 7);
    await db.backup.create({
      data: {
        madrasaId,
        type: "AUTO",
        fileRef: `backup_${madrasaId.slice(-4)}_${autoBackupDate.toISOString().split("T")[0]}.db`,
      },
    });

    return NextResponse.json({
      message: "ڈمی ڈیٹا کامیابی سے بن گیا",
      generated: {
        classes: createdClasses.length,
        teachers: createdTeachers.length,
        students: createdStudents.length,
        parents: parentCount,
        exams: 2,
        holidays: 3,
        backups: 2,
      },
    });
  } catch (error) {
    console.error("Dummy data error:", error);
    return NextResponse.json(
      { error: "ڈمی ڈیٹا بنانے میں مسئلہ ہوا" },
      { status: 500 }
    );
  }
}
