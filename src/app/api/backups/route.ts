import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";
import bcrypt from "bcryptjs";

// GET /api/backups - Get backup history
export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "غیر مجاز - پہلے لاگ ان کریں" }, { status: 401 });
    }

    const madrasaId = req.nextUrl.searchParams.get("madrasaId");
    if (!madrasaId) {
      return NextResponse.json({ error: "madrasaId ضروری ہے" }, { status: 400 });
    }

    const backups = await db.backup.findMany({
      where: { madrasaId },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ backups });
  } catch (error) {
    console.error("Backups GET error:", error);
    return NextResponse.json({ error: "بیک اپ لوڈ کرنے میں مسئلہ" }, { status: 500 });
  }
}

// POST /api/backups - Create manual backup
export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "غیر مجاز - پہلے لاگ ان کریں" }, { status: 401 });
    }

    if (user.role !== "NAZIM" && user.role !== "ADMIN") {
      return NextResponse.json({ error: "صرف ناظم بیک اپ بنا سکتے ہیں" }, { status: 403 });
    }

    const body = await req.json();
    const { madrasaId } = body;

    if (!madrasaId) {
      return NextResponse.json({ error: "madrasaId ضروری ہے" }, { status: 400 });
    }

    // Export all madrasa data as JSON
    const [
      madrasa,
      classes,
      students,
      teachers,
      diaryEntries,
      attendanceRecords,
      holidays,
      exams,
    ] = await Promise.all([
      db.madrasa.findUnique({ where: { id: madrasaId } }),
      db.class.findMany({ where: { madrasaId } }),
      db.student.findMany({
        where: { madrasaId },
        include: { classHistory: true },
      }),
      db.user.findMany({
        where: { madrasaId, role: "USTAD" },
        select: {
          id: true,
          name: true,
          username: true,
          email: true,
          phone: true,
          password: true,
          plainPassword: true,
          role: true,
          status: true,
          isPremium: true,
          madrasaId: true,
          teacherClasses: { select: { id: true, classId: true, teacherId: true } },
          createdAt: true,
          updatedAt: true,
        },
      }),
      db.diary.findMany({
        where: { student: { madrasaId } },
        include: { manzilEntries: true },
      }),
      db.attendance.findMany({
        where: { student: { madrasaId } },
      }),
      db.holiday.findMany({ where: { madrasaId } }),
      db.exam.findMany({
        where: { madrasaId },
        include: {
          classes: true,
          categories: true,
          results: { include: { marks: true } },
        },
      }),
    ]);

    const backupData = {
      exportedAt: new Date().toISOString(),
      madrasa,
      classes,
      students,
      teachers,
      diaryEntries,
      attendanceRecords,
      holidays,
      exams,
    };

    const fileRef = `backup_${madrasaId}_${Date.now()}.json`;

    // Create backup record
    const backup = await db.backup.create({
      data: {
        madrasaId,
        type: "MANUAL",
        fileRef,
      },
    });

    return NextResponse.json({
      backup,
      data: backupData,
    });
  } catch (error) {
    console.error("Backup POST error:", error);
    return NextResponse.json({ error: "بیک اپ بنانے میں مسئلہ" }, { status: 500 });
  }
}

// PUT /api/backups - Restore from backup
export async function PUT(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "غیر مجاز - پہلے لاگ ان کریں" }, { status: 401 });
    }

    if (user.role !== "NAZIM" && user.role !== "ADMIN") {
      return NextResponse.json({ error: "صرف ناظم ری اسٹور کر سکتے ہیں" }, { status: 403 });
    }

    const body = await req.json();
    const { madrasaId, backupData } = body;

    if (!madrasaId || !backupData) {
      return NextResponse.json({ error: "madrasaId اور backupData ضروری ہیں" }, { status: 400 });
    }

    // Validate backup structure
    if (!backupData.madrasa || !backupData.exportedAt) {
      return NextResponse.json({ error: "بیک اپ فائل درست نہیں - madrasa یا exportedAt غائب ہے" }, { status: 400 });
    }

    // Verify backup's madrasaId matches the requesting user's madrasaId
    if (backupData.madrasa.id !== madrasaId) {
      return NextResponse.json({ error: "یہ بیک اپ اس مدرسے کا نہیں ہے" }, { status: 400 });
    }

    // Ensure the user belongs to this madrasa
    if (user.madrasaId !== madrasaId) {
      return NextResponse.json({ error: "آپ اس مدرسے کا بیک اپ ری اسٹور نہیں کر سکتے" }, { status: 403 });
    }

    // Perform restore in a transaction
    await db.$transaction(async (tx) => {
      // ── Phase 1: Collect existing IDs for targeted deletion ──
      const studentIds = (await tx.student.findMany({ where: { madrasaId }, select: { id: true } })).map((s) => s.id);
      const classIds = (await tx.class.findMany({ where: { madrasaId }, select: { id: true } })).map((c) => c.id);
      const examIds = (await tx.exam.findMany({ where: { madrasaId }, select: { id: true } })).map((e) => e.id);
      const diaryIds =
        studentIds.length > 0
          ? (await tx.diary.findMany({ where: { studentId: { in: studentIds } }, select: { id: true } })).map((d) => d.id)
          : [];
      const resultIds =
        examIds.length > 0
          ? (await tx.result.findMany({ where: { examId: { in: examIds } }, select: { id: true } })).map((r) => r.id)
          : [];
      const examinerIds =
        examIds.length > 0
          ? (await tx.examiner.findMany({ where: { examId: { in: examIds } }, select: { id: true } })).map((e) => e.id)
          : [];

      // ── Phase 2: Delete existing data (leaf → root, respecting FK order) ──

      // Exam-related leaves
      if (resultIds.length > 0) await tx.resultMark.deleteMany({ where: { resultId: { in: resultIds } } });
      if (examIds.length > 0) {
        await tx.result.deleteMany({ where: { examId: { in: examIds } } });
        if (examinerIds.length > 0) await tx.examinerClass.deleteMany({ where: { examinerId: { in: examinerIds } } });
        await tx.examiner.deleteMany({ where: { examId: { in: examIds } } });
        await tx.examCategory.deleteMany({ where: { examId: { in: examIds } } });
        await tx.examClass.deleteMany({ where: { examId: { in: examIds } } });
      }
      await tx.exam.deleteMany({ where: { madrasaId } });

      // Diary-related leaves
      if (diaryIds.length > 0) await tx.manzilEntry.deleteMany({ where: { diaryId: { in: diaryIds } } });

      // Student-related
      if (studentIds.length > 0) {
        await tx.diary.deleteMany({ where: { studentId: { in: studentIds } } });
        await tx.attendance.deleteMany({ where: { studentId: { in: studentIds } } });
        await tx.classHistory.deleteMany({ where: { studentId: { in: studentIds } } });
        await tx.parentStudent.deleteMany({ where: { studentId: { in: studentIds } } });
      }

      // Class-related
      if (classIds.length > 0) await tx.classTeacher.deleteMany({ where: { classId: { in: classIds } } });

      // Announcements
      await tx.announcement.deleteMany({ where: { madrasaId } });

      // Core entities
      await tx.student.deleteMany({ where: { madrasaId } });
      await tx.class.deleteMany({ where: { madrasaId } });
      await tx.holiday.deleteMany({ where: { madrasaId } });
      await tx.user.deleteMany({ where: { madrasaId, role: "USTAD" } });

      // ── Phase 3: Insert from backup (root → leaf, respecting FK order) ──

      // Update madrasa settings (preserve nazimId, madrasaUsername, madrasaPassword)
      await tx.madrasa.update({
        where: { id: madrasaId },
        data: {
          name: backupData.madrasa.name,
          weeklyHoliday: backupData.madrasa.weeklyHoliday,
          fontName: backupData.madrasa.fontName,
          fontSize: backupData.madrasa.fontSize,
          autoBackup: backupData.madrasa.autoBackup,
          address: backupData.madrasa.address ?? null,
          city: backupData.madrasa.city ?? null,
          phone: backupData.madrasa.phone ?? null,
        },
      });

      // Classes
      if (backupData.classes?.length) {
        for (const cls of backupData.classes) {
          await tx.class.create({
            data: {
              id: cls.id,
              name: cls.name,
              madrasaId,
              createdAt: cls.createdAt ? new Date(cls.createdAt) : undefined,
              updatedAt: cls.updatedAt ? new Date(cls.updatedAt) : undefined,
            },
          });
        }
      }

      // Teachers (User with role USTAD)
      if (backupData.teachers?.length) {
        for (const teacher of backupData.teachers) {
          const username = teacher.username || `u_${teacher.id.substring(0, 8)}`;
          const plainPassword = teacher.plainPassword || String(Math.floor(100000 + Math.random() * 900000));
          const hashedPassword = teacher.password || (await bcrypt.hash(plainPassword, 10));

          await tx.user.create({
            data: {
              id: teacher.id,
              name: teacher.name,
              username,
              email: teacher.email ?? null,
              phone: teacher.phone ?? null,
              password: hashedPassword,
              plainPassword,
              role: teacher.role || "USTAD",
              status: teacher.status || "APPROVED",
              isPremium: teacher.isPremium || false,
              madrasaId,
              createdAt: teacher.createdAt ? new Date(teacher.createdAt) : undefined,
              updatedAt: teacher.updatedAt ? new Date(teacher.updatedAt) : undefined,
            },
          });
        }
      }

      // ClassTeacher (from teachers' teacherClasses)
      if (backupData.teachers?.length) {
        for (const teacher of backupData.teachers) {
          if (teacher.teacherClasses?.length) {
            for (const ct of teacher.teacherClasses) {
              await tx.classTeacher.create({
                data: {
                  id: ct.id,
                  classId: ct.classId,
                  teacherId: teacher.id,
                },
              });
            }
          }
        }
      }

      // Students (strip relation fields)
      if (backupData.students?.length) {
        for (const student of backupData.students) {
          await tx.student.create({
            data: {
              id: student.id,
              name: student.name,
              fatherName: student.fatherName,
              dateOfBirth: student.dateOfBirth ? new Date(student.dateOfBirth) : null,
              admissionDate: student.admissionDate ? new Date(student.admissionDate) : new Date(),
              fatherWhatsapp: student.fatherWhatsapp ?? null,
              homeAddress: student.homeAddress ?? null,
              rollNumber: student.rollNumber,
              currentClassId: student.currentClassId,
              madrasaId,
              isActive: student.isActive !== undefined ? student.isActive : true,
              createdAt: student.createdAt ? new Date(student.createdAt) : undefined,
              updatedAt: student.updatedAt ? new Date(student.updatedAt) : undefined,
            },
          });
        }
      }

      // ClassHistory (from students' classHistory)
      if (backupData.students?.length) {
        for (const student of backupData.students) {
          if (student.classHistory?.length) {
            for (const ch of student.classHistory) {
              await tx.classHistory.create({
                data: {
                  id: ch.id,
                  studentId: student.id,
                  classId: ch.classId,
                  fromDate: ch.fromDate ? new Date(ch.fromDate) : new Date(),
                  toDate: ch.toDate ? new Date(ch.toDate) : null,
                },
              });
            }
          }
        }
      }

      // Holidays
      if (backupData.holidays?.length) {
        for (const holiday of backupData.holidays) {
          await tx.holiday.create({
            data: {
              id: holiday.id,
              madrasaId,
              title: holiday.title,
              fromDate: new Date(holiday.fromDate),
              toDate: new Date(holiday.toDate),
              createdAt: holiday.createdAt ? new Date(holiday.createdAt) : undefined,
            },
          });
        }
      }

      // Diary entries (strip manzilEntries)
      if (backupData.diaryEntries?.length) {
        for (const diary of backupData.diaryEntries) {
          await tx.diary.create({
            data: {
              id: diary.id,
              studentId: diary.studentId,
              date: new Date(diary.date),
              ustadId: diary.ustadId,
              classId: diary.classId,
              sabaqSurahId: diary.sabaqSurahId ?? null,
              sabaqAyatFrom: diary.sabaqAyatFrom ?? null,
              sabaqAyatTo: diary.sabaqAyatTo ?? null,
              sabaqErrors: diary.sabaqErrors ?? 0,
              sabaqQuality: diary.sabaqQuality ?? null,
              sabqiDelivered: diary.sabqiDelivered !== undefined ? diary.sabqiDelivered : true,
              sabqiErrors: diary.sabqiErrors ?? 0,
              sabqiQuality: diary.sabqiQuality ?? null,
              note: diary.note ?? null,
              noteSeenByParent: diary.noteSeenByParent ?? false,
              isHoliday: diary.isHoliday ?? false,
              createdAt: diary.createdAt ? new Date(diary.createdAt) : undefined,
              updatedAt: diary.updatedAt ? new Date(diary.updatedAt) : undefined,
            },
          });
        }
      }

      // ManzilEntries (from diaryEntries' manzilEntries)
      if (backupData.diaryEntries?.length) {
        for (const diary of backupData.diaryEntries) {
          if (diary.manzilEntries?.length) {
            for (const me of diary.manzilEntries) {
              await tx.manzilEntry.create({
                data: {
                  id: me.id,
                  diaryId: diary.id,
                  parahId: me.parahId,
                  isHalf: me.isHalf ?? false,
                  errors: me.errors ?? 0,
                  quality: me.quality ?? null,
                },
              });
            }
          }
        }
      }

      // Attendance records
      if (backupData.attendanceRecords?.length) {
        for (const att of backupData.attendanceRecords) {
          await tx.attendance.create({
            data: {
              id: att.id,
              studentId: att.studentId,
              date: new Date(att.date),
              status: att.status || "PRESENT",
              markedBy: att.markedBy,
              classId: att.classId,
              createdAt: att.createdAt ? new Date(att.createdAt) : undefined,
            },
          });
        }
      }

      // Exams (with nested classes, categories, results)
      if (backupData.exams?.length) {
        for (const exam of backupData.exams) {
          await tx.exam.create({
            data: {
              id: exam.id,
              madrasaId,
              title: exam.title,
              date: new Date(exam.date),
              totalMarks: exam.totalMarks,
              isActive: exam.isActive !== undefined ? exam.isActive : true,
              createdAt: exam.createdAt ? new Date(exam.createdAt) : undefined,
              updatedAt: exam.updatedAt ? new Date(exam.updatedAt) : undefined,
            },
          });

          // ExamClasses
          if (exam.classes?.length) {
            for (const ec of exam.classes) {
              await tx.examClass.create({
                data: {
                  id: ec.id,
                  examId: exam.id,
                  classId: ec.classId,
                },
              });
            }
          }

          // ExamCategories
          if (exam.categories?.length) {
            for (const cat of exam.categories) {
              await tx.examCategory.create({
                data: {
                  id: cat.id,
                  examId: exam.id,
                  name: cat.name,
                  totalMarks: cat.totalMarks,
                },
              });
            }
          }

          // Results (with nested marks)
          if (exam.results?.length) {
            for (const result of exam.results) {
              await tx.result.create({
                data: {
                  id: result.id,
                  examId: exam.id,
                  studentId: result.studentId,
                  totalObtained: result.totalObtained ?? 0,
                  position: result.position ?? null,
                  examinerNote: result.examinerNote ?? null,
                  createdAt: result.createdAt ? new Date(result.createdAt) : undefined,
                },
              });

              // ResultMarks
              if (result.marks?.length) {
                for (const rm of result.marks) {
                  await tx.resultMark.create({
                    data: {
                      id: rm.id,
                      resultId: result.id,
                      categoryId: rm.categoryId,
                      obtained: rm.obtained,
                    },
                  });
                }
              }
            }
          }
        }
      }
    });

    return NextResponse.json({ success: true, message: "بیک اپ کامیابی سے ری اسٹور ہو گیا" });
  } catch (error) {
    console.error("Backup PUT error:", error);
    return NextResponse.json({ error: "بیک اپ ری اسٹور کرنے میں مسئلہ" }, { status: 500 });
  }
}
