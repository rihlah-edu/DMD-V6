import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";
import bcrypt from "bcryptjs";

const BACKUP_VERSION = "2.0";

// ═══════════════════════════════════════════════════════════════
// GET /api/backup?madrasaId=xxx — Generate a full backup JSON file
// ═══════════════════════════════════════════════════════════════
export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (user.role !== "NAZIM" && user.role !== "ADMIN") {
      return NextResponse.json({ error: "Only administrators can create backups" }, { status: 403 });
    }

    const madrasaId = req.nextUrl.searchParams.get("madrasaId");
    if (!madrasaId) {
      return NextResponse.json({ error: "madrasaId is required" }, { status: 400 });
    }

    if (user.madrasaId !== madrasaId && user.role !== "ADMIN") {
      return NextResponse.json({ error: "You can only backup your own madrasa" }, { status: 403 });
    }

    // Query ALL data for the given madrasa
    const [
      madrasa,
      classes,
      students,
      teachers,
      examiners,
      parents,
      diaryEntries,
      attendanceRecords,
      holidays,
      exams,
      announcements,
      subscriptions,
      parentStudents,
      studentSummaries,
      auditLogs,
    ] = await Promise.all([
      db.madrasa.findUnique({ where: { id: madrasaId } }),
      db.class.findMany({ where: { madrasaId } }),
      db.student.findMany({
        where: { madrasaId },
        include: { classHistory: true },
      }),
      // Teachers (USTAD role)
      db.user.findMany({
        where: { madrasaId, role: "USTAD" },
        select: {
          id: true, name: true, username: true, email: true, phone: true,
          password: true, plainPassword: true, role: true, status: true,
          isPremium: true, madrasaId: true,
          teacherClasses: { select: { id: true, classId: true, teacherId: true } },
          createdAt: true, updatedAt: true,
        },
      }),
      // Examiners (MUMTAHIN role) with their Examiner + ExaminerClass records
      db.user.findMany({
        where: { madrasaId, role: "MUMTAHIN" },
        select: {
          id: true, name: true, username: true, email: true, phone: true,
          password: true, plainPassword: true, role: true, status: true,
          isPremium: true, madrasaId: true,
          examinerAssignments: {
            include: { classes: true },
          },
          createdAt: true, updatedAt: true,
        },
      }),
      // Parents (PARENT role)
      db.user.findMany({
        where: { madrasaId, role: "PARENT" },
        select: {
          id: true, name: true, username: true, email: true, phone: true,
          password: true, plainPassword: true, role: true, status: true,
          isPremium: true, madrasaId: true,
          parentChildren: { select: { id: true, studentId: true, parentId: true } },
          createdAt: true, updatedAt: true,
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
          examiners: { include: { classes: true } },
          results: { include: { marks: true } },
        },
      }),
      db.announcement.findMany({ where: { madrasaId } }),
      db.subscription.findMany({ where: { madrasaId } }),
      db.parentStudent.findMany({
        where: { student: { madrasaId } },
      }),
      db.studentSummary.findMany({
        where: { student: { madrasaId } },
      }),
      db.studentAuditLog.findMany({
        where: { student: { madrasaId } },
      }),
    ]);

    if (!madrasa) {
      return NextResponse.json({ error: "Madrasa not found" }, { status: 404 });
    }

    const counts = {
      students: students.length,
      classes: classes.length,
      teachers: teachers.length,
      examiners: examiners.length,
      parents: parents.length,
      attendance: attendanceRecords.length,
      diary: diaryEntries.length,
      exams: exams.length,
      results: exams.reduce((sum, e) => sum + (e.results?.length || 0), 0),
      announcements: announcements.length,
      holidays: holidays.length,
      subscriptions: subscriptions.length,
    };

    const backupData = {
      version: BACKUP_VERSION,
      exportedAt: new Date().toISOString(),
      madrasaName: madrasa.name,
      counts,
      madrasa,
      classes,
      students,
      teachers,
      examiners,
      parents,
      parentStudents,
      studentSummaries,
      auditLogs,
      diaryEntries,
      attendanceRecords,
      holidays,
      exams,
      announcements,
      subscriptions,
    };

    // Create a backup record
    await db.backup.create({
      data: {
        madrasaId,
        type: "MANUAL",
        fileRef: `backup_${madrasaId}_${Date.now()}.json`,
      },
    });

    const safeName = (madrasa.name || "maktab").replace(/[^a-zA-Z0-9\u0600-\u06FF]/g, "_");
    const fileName = `backup_${safeName}_${new Date().toISOString().split("T")[0]}.json`;

    return new NextResponse(JSON.stringify(backupData, null, 2), {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        "Content-Disposition": `attachment; filename="${encodeURIComponent(fileName)}"`,
      },
    });
  } catch (error) {
    console.error("Backup GET error:", error);
    return NextResponse.json({ error: "Failed to create backup" }, { status: 500 });
  }
}

// ═══════════════════════════════════════════════════════════════
// POST /api/backup — Restore from backup JSON (FULL REPLACE)
// Deletes all existing madrasa data first, then inserts backup data.
// ═══════════════════════════════════════════════════════════════
export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (user.role !== "NAZIM" && user.role !== "ADMIN") {
      return NextResponse.json({ error: "Only administrators can restore backups" }, { status: 403 });
    }

    // Parse backup data from request
    let backupData: any;
    const contentType = req.headers.get("content-type") || "";

    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      const file = formData.get("file");
      if (!file || !(file instanceof File)) {
        return NextResponse.json({ error: "No backup file provided" }, { status: 400 });
      }
      const text = await file.text();
      backupData = JSON.parse(text);
    } else {
      const body = await req.json();
      backupData = body.backupData || body;
    }

    // Validate the backup format
    if (!backupData.madrasa || !backupData.exportedAt) {
      return NextResponse.json({ error: "Invalid backup file: missing madrasa or exportedAt" }, { status: 400 });
    }

    const madrasaId = user.madrasaId;
    if (!madrasaId) {
      return NextResponse.json({ error: "No madrasa associated with your account" }, { status: 400 });
    }

    // Verify backup's madrasaId matches (for v2.0 with madrasa.id, or v1.0)
    if (backupData.madrasa.id && backupData.madrasa.id !== madrasaId && user.role !== "ADMIN") {
      return NextResponse.json({ error: "This backup belongs to a different madrasa" }, { status: 400 });
    }

    const restoredCounts = {
      classes: 0,
      teachers: 0,
      examiners: 0,
      parents: 0,
      students: 0,
      holidays: 0,
      diary: 0,
      attendance: 0,
      exams: 0,
      announcements: 0,
      subscriptions: 0,
    };

    // Perform FULL REPLACE restore in a transaction
    await db.$transaction(async (tx) => {

      // ═══════════════════════════════════════════════════════
      // PHASE 1: Collect IDs for targeted deletion
      // ═══════════════════════════════════════════════════════
      const studentIds = (await tx.student.findMany({ where: { madrasaId }, select: { id: true } })).map(s => s.id);
      const classIds = (await tx.class.findMany({ where: { madrasaId }, select: { id: true } })).map(c => c.id);
      const examIds = (await tx.exam.findMany({ where: { madrasaId }, select: { id: true } })).map(e => e.id);
      const examinerIds = examIds.length > 0
        ? (await tx.examiner.findMany({ where: { examId: { in: examIds } }, select: { id: true } })).map(e => e.id)
        : [];
      const resultIds = examIds.length > 0
        ? (await tx.result.findMany({ where: { examId: { in: examIds } }, select: { id: true } })).map(r => r.id)
        : [];
      const diaryIds = studentIds.length > 0
        ? (await tx.diary.findMany({ where: { studentId: { in: studentIds } }, select: { id: true } })).map(d => d.id)
        : [];
      const nonNazimUserIds = (await tx.user.findMany({
        where: { madrasaId, role: { in: ["USTAD", "MUMTAHIN", "PARENT"] } },
        select: { id: true },
      })).map(u => u.id);

      // ═══════════════════════════════════════════════════════
      // PHASE 2: Delete existing data (LEAF → ROOT, FK order)
      // ═══════════════════════════════════════════════════════

      // Exam leaves
      if (resultIds.length > 0) await tx.resultMark.deleteMany({ where: { resultId: { in: resultIds } } });
      if (examIds.length > 0) {
        await tx.result.deleteMany({ where: { examId: { in: examIds } } });
        if (examinerIds.length > 0) await tx.examinerClass.deleteMany({ where: { examinerId: { in: examinerIds } } });
        await tx.examiner.deleteMany({ where: { examId: { in: examIds } } });
        await tx.examCategory.deleteMany({ where: { examId: { in: examIds } } });
        await tx.examClass.deleteMany({ where: { examId: { in: examIds } } });
      }
      await tx.exam.deleteMany({ where: { madrasaId } });

      // Diary leaves
      if (diaryIds.length > 0) await tx.manzilEntry.deleteMany({ where: { diaryId: { in: diaryIds } } });

      // Student-related
      if (studentIds.length > 0) {
        await tx.diary.deleteMany({ where: { studentId: { in: studentIds } } });
        await tx.attendance.deleteMany({ where: { studentId: { in: studentIds } } });
        await tx.studentAuditLog.deleteMany({ where: { studentId: { in: studentIds } } });
        await tx.studentSummary.deleteMany({ where: { studentId: { in: studentIds } } });
        await tx.parentStudent.deleteMany({ where: { studentId: { in: studentIds } } });
        await tx.classHistory.deleteMany({ where: { studentId: { in: studentIds } } });
      }

      // Class-related
      if (classIds.length > 0) await tx.classTeacher.deleteMany({ where: { classId: { in: classIds } } });

      // Announcements, Holidays, Subscriptions
      await tx.announcement.deleteMany({ where: { madrasaId } });
      await tx.holiday.deleteMany({ where: { madrasaId } });
      await tx.subscription.deleteMany({ where: { madrasaId } });

      // Core entities (students before users because students reference classId)
      await tx.student.deleteMany({ where: { madrasaId } });
      await tx.class.deleteMany({ where: { madrasaId } });

      // Users (USTAD, MUMTAHIN, PARENT) — NEVER delete NAZIM
      if (nonNazimUserIds.length > 0) {
        await tx.user.deleteMany({ where: { id: { in: nonNazimUserIds } } });
      }

      // Backup history records (keep them or delete — we'll keep them for audit)
      // await tx.backup.deleteMany({ where: { madrasaId } });

      // ═══════════════════════════════════════════════════════
      // PHASE 3: Insert from backup (ROOT → LEAF, FK order)
      // ═══════════════════════════════════════════════════════

      // ── Update madrasa settings (preserve nazimId, username, password) ──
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

      // ── Classes ──
      if (backupData.classes?.length) {
        for (const cls of backupData.classes) {
          await tx.class.create({
            data: {
              id: cls.id, name: cls.name, madrasaId,
              createdAt: cls.createdAt ? new Date(cls.createdAt) : undefined,
              updatedAt: cls.updatedAt ? new Date(cls.updatedAt) : undefined,
            },
          });
        }
        restoredCounts.classes = backupData.classes.length;
      }

      // ── Teachers (USTAD) ──
      if (backupData.teachers?.length) {
        for (const teacher of backupData.teachers) {
          const username = teacher.username || `u_${teacher.id.substring(0, 8)}`;
          const plainPassword = teacher.plainPassword || String(Math.floor(100000 + Math.random() * 900000));
          const hashedPassword = teacher.password || (await bcrypt.hash(plainPassword, 10));

          await tx.user.create({
            data: {
              id: teacher.id, name: teacher.name, username,
              email: teacher.email ?? `${username}@hifz.app`,
              phone: teacher.phone ?? null,
              password: hashedPassword, plainPassword,
              role: "USTAD", status: teacher.status || "APPROVED",
              isPremium: teacher.isPremium || false, madrasaId,
              createdAt: teacher.createdAt ? new Date(teacher.createdAt) : undefined,
              updatedAt: teacher.updatedAt ? new Date(teacher.updatedAt) : undefined,
            },
          });

          // ClassTeacher assignments
          if (teacher.teacherClasses?.length) {
            for (const ct of teacher.teacherClasses) {
              await tx.classTeacher.create({
                data: { id: ct.id, classId: ct.classId, teacherId: teacher.id },
              });
            }
          }
        }
        restoredCounts.teachers = backupData.teachers.length;
      }

      // ── Examiners (MUMTAHIN users) ──
      if (backupData.examiners?.length) {
        for (const ex of backupData.examiners) {
          const username = ex.username || `m_${ex.id.substring(0, 8)}`;
          const plainPassword = ex.plainPassword || String(Math.floor(100000 + Math.random() * 900000));
          const hashedPassword = ex.password || (await bcrypt.hash(plainPassword, 10));

          await tx.user.create({
            data: {
              id: ex.id, name: ex.name, username,
              email: ex.email ?? `${username}@hifz.app`,
              phone: ex.phone ?? null,
              password: hashedPassword, plainPassword,
              role: "MUMTAHIN", status: ex.status || "APPROVED",
              isPremium: false, madrasaId,
              createdAt: ex.createdAt ? new Date(ex.createdAt) : undefined,
              updatedAt: ex.updatedAt ? new Date(ex.updatedAt) : undefined,
            },
          });

          // Examiner records (if embedded in examiner user data)
          if (ex.examinerAssignments?.length) {
            for (const ea of ex.examinerAssignments) {
              await tx.examiner.create({
                data: {
                  id: ea.id, examId: ea.examId, userId: ex.id,
                  username: ea.username || username,
                  password: ea.password || hashedPassword,
                  expiresAt: ea.expiresAt ? new Date(ea.expiresAt) : new Date(),
                  isActive: ea.isActive !== undefined ? ea.isActive : true,
                  classNote: ea.classNote ?? null,
                  createdAt: ea.createdAt ? new Date(ea.createdAt) : undefined,
                  classes: ea.classes?.length ? {
                    create: ea.classes.map((ec: any) => ({
                      id: ec.id, classId: ec.classId,
                    })),
                  } : undefined,
                },
              });
            }
          }
        }
        restoredCounts.examiners = backupData.examiners.length;
      }

      // ── Parents (PARENT users) ──
      if (backupData.parents?.length) {
        for (const parent of backupData.parents) {
          const username = parent.username || `p_${parent.id.substring(0, 8)}`;
          const plainPassword = parent.plainPassword || String(Math.floor(100000 + Math.random() * 900000));
          const hashedPassword = parent.password || (await bcrypt.hash(plainPassword, 10));

          await tx.user.create({
            data: {
              id: parent.id, name: parent.name, username,
              email: parent.email ?? `${username}@hifz.app`,
              phone: parent.phone ?? null,
              password: hashedPassword, plainPassword,
              role: "PARENT", status: parent.status || "APPROVED",
              isPremium: false, madrasaId,
              createdAt: parent.createdAt ? new Date(parent.createdAt) : undefined,
              updatedAt: parent.updatedAt ? new Date(parent.updatedAt) : undefined,
            },
          });
        }
        restoredCounts.parents = backupData.parents.length;
      }

      // ── Students ──
      if (backupData.students?.length) {
        for (const student of backupData.students) {
          await tx.student.create({
            data: {
              id: student.id, name: student.name, fatherName: student.fatherName,
              dateOfBirth: student.dateOfBirth ? new Date(student.dateOfBirth) : null,
              admissionDate: student.admissionDate ? new Date(student.admissionDate) : new Date(),
              exitDate: student.exitDate ? new Date(student.exitDate) : null,
              lastAcademicRecord: student.lastAcademicRecord ?? null,
              annualResult: student.annualResult ?? null,
              fatherWhatsapp: student.fatherWhatsapp ?? null,
              homeAddress: student.homeAddress ?? null,
              rollNumber: student.rollNumber,
              currentClassId: student.currentClassId, madrasaId,
              isActive: student.isActive !== undefined ? student.isActive : true,
              createdAt: student.createdAt ? new Date(student.createdAt) : undefined,
              updatedAt: student.updatedAt ? new Date(student.updatedAt) : undefined,
            },
          });

          // ClassHistory
          if (student.classHistory?.length) {
            for (const ch of student.classHistory) {
              await tx.classHistory.create({
                data: {
                  id: ch.id, studentId: student.id, classId: ch.classId,
                  fromDate: ch.fromDate ? new Date(ch.fromDate) : new Date(),
                  toDate: ch.toDate ? new Date(ch.toDate) : null,
                },
              });
            }
          }
        }
        restoredCounts.students = backupData.students.length;
      }

      // ── ParentStudent links ──
      if (backupData.parentStudents?.length) {
        for (const ps of backupData.parentStudents) {
          await tx.parentStudent.create({
            data: { id: ps.id, parentId: ps.parentId, studentId: ps.studentId },
          });
        }
      }

      // ── Student Summaries ──
      if (backupData.studentSummaries?.length) {
        for (const ss of backupData.studentSummaries) {
          await tx.studentSummary.create({
            data: {
              id: ss.id, studentId: ss.studentId,
              studentName: ss.studentName, fatherName: ss.fatherName,
              rollNumber: ss.rollNumber,
              admissionDate: ss.admissionDate ? new Date(ss.admissionDate) : new Date(),
              exitDate: ss.exitDate ? new Date(ss.exitDate) : new Date(),
              lastClass: ss.lastClass ?? "",
              lastAcademicRecord: ss.lastAcademicRecord ?? null,
              annualResult: ss.annualResult ?? null,
              totalAttendancePercent: ss.totalAttendancePercent ?? 0,
              totalSabaqEntries: ss.totalSabaqEntries ?? 0,
              totalSabqiEntries: ss.totalSabqiEntries ?? 0,
              totalManzilEntries: ss.totalManzilEntries ?? 0,
              importantNotes: ss.importantNotes ?? null,
              studentActiveDuration: ss.studentActiveDuration ?? null,
              archiveDate: ss.archiveDate ? new Date(ss.archiveDate) : new Date(),
              createdAt: ss.createdAt ? new Date(ss.createdAt) : undefined,
            },
          });
        }
      }

      // ── Student Audit Logs ──
      if (backupData.auditLogs?.length) {
        for (const al of backupData.auditLogs) {
          await tx.studentAuditLog.create({
            data: {
              id: al.id, studentId: al.studentId,
              adminId: al.adminId, adminName: al.adminName,
              studentName: al.studentName,
              previousStatus: al.previousStatus ?? "ACTIVE",
              newStatus: al.newStatus ?? "INACTIVE",
              action: al.action,
              notes: al.notes ?? null,
              createdAt: al.createdAt ? new Date(al.createdAt) : undefined,
            },
          });
        }
      }

      // ── Holidays ──
      if (backupData.holidays?.length) {
        for (const holiday of backupData.holidays) {
          await tx.holiday.create({
            data: {
              id: holiday.id, madrasaId, title: holiday.title,
              fromDate: new Date(holiday.fromDate), toDate: new Date(holiday.toDate),
              createdAt: holiday.createdAt ? new Date(holiday.createdAt) : undefined,
            },
          });
        }
        restoredCounts.holidays = backupData.holidays.length;
      }

      // ── Diary entries ──
      if (backupData.diaryEntries?.length) {
        for (const diary of backupData.diaryEntries) {
          await tx.diary.create({
            data: {
              id: diary.id, studentId: diary.studentId,
              date: new Date(diary.date), ustadId: diary.ustadId, classId: diary.classId,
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

          // ManzilEntries
          if (diary.manzilEntries?.length) {
            for (const me of diary.manzilEntries) {
              await tx.manzilEntry.create({
                data: {
                  id: me.id, diaryId: diary.id, parahId: me.parahId,
                  isHalf: me.isHalf ?? false, errors: me.errors ?? 0, quality: me.quality ?? null,
                },
              });
            }
          }
        }
        restoredCounts.diary = backupData.diaryEntries.length;
      }

      // ── Attendance ──
      if (backupData.attendanceRecords?.length) {
        for (const att of backupData.attendanceRecords) {
          await tx.attendance.create({
            data: {
              id: att.id, studentId: att.studentId,
              date: new Date(att.date), status: att.status || "PRESENT",
              markedBy: att.markedBy, classId: att.classId,
              createdAt: att.createdAt ? new Date(att.createdAt) : undefined,
            },
          });
        }
        restoredCounts.attendance = backupData.attendanceRecords.length;
      }

      // ── Announcements ──
      if (backupData.announcements?.length) {
        for (const ann of backupData.announcements) {
          await tx.announcement.create({
            data: {
              id: ann.id, madrasaId, title: ann.title, content: ann.content,
              expiryDate: ann.expiryDate ? new Date(ann.expiryDate) : null,
              targetRole: ann.targetRole || "PARENT",
              targetType: ann.targetType || "GROUP",
              targetUserId: ann.targetUserId ?? null,
              createdBy: ann.createdBy || user.id,
              isActive: ann.isActive !== undefined ? ann.isActive : true,
              createdAt: ann.createdAt ? new Date(ann.createdAt) : undefined,
            },
          });
        }
        restoredCounts.announcements = backupData.announcements.length;
      }

      // ── Exams (with nested: classes, categories, examiners, results, marks) ──
      if (backupData.exams?.length) {
        for (const exam of backupData.exams) {
          await tx.exam.create({
            data: {
              id: exam.id, madrasaId, title: exam.title,
              date: new Date(exam.date), totalMarks: exam.totalMarks,
              isActive: exam.isActive !== undefined ? exam.isActive : true,
              createdAt: exam.createdAt ? new Date(exam.createdAt) : undefined,
              updatedAt: exam.updatedAt ? new Date(exam.updatedAt) : undefined,
            },
          });

          // ExamClasses
          if (exam.classes?.length) {
            for (const ec of exam.classes) {
              await tx.examClass.create({
                data: { id: ec.id, examId: exam.id, classId: ec.classId },
              });
            }
          }

          // ExamCategories
          if (exam.categories?.length) {
            for (const cat of exam.categories) {
              await tx.examCategory.create({
                data: { id: cat.id, examId: exam.id, name: cat.name, totalMarks: cat.totalMarks },
              });
            }
          }

          // Examiners (embedded in exam data)
          if (exam.examiners?.length) {
            for (const ex of exam.examiners) {
              // Only create if not already created from examiners array
              const existing = await tx.examiner.findUnique({ where: { id: ex.id } });
              if (!existing) {
                await tx.examiner.create({
                  data: {
                    id: ex.id, examId: exam.id, userId: ex.userId,
                    username: ex.username,
                    password: ex.password,
                    expiresAt: ex.expiresAt ? new Date(ex.expiresAt) : new Date(),
                    isActive: ex.isActive !== undefined ? ex.isActive : true,
                    classNote: ex.classNote ?? null,
                    createdAt: ex.createdAt ? new Date(ex.createdAt) : undefined,
                    classes: ex.classes?.length ? {
                      create: ex.classes.map((ec: any) => ({
                        id: ec.id, classId: ec.classId,
                      })),
                    } : undefined,
                  },
                });
              } else {
                // Create ExaminerClass entries if not already created
                if (ex.classes?.length) {
                  for (const ec of ex.classes) {
                    const existingEC = await tx.examinerClass.findUnique({ where: { id: ec.id } });
                    if (!existingEC) {
                      await tx.examinerClass.create({
                        data: { id: ec.id, examinerId: ex.id, classId: ec.classId },
                      });
                    }
                  }
                }
              }
            }
          }

          // Results (with nested marks)
          if (exam.results?.length) {
            for (const result of exam.results) {
              await tx.result.create({
                data: {
                  id: result.id, examId: exam.id, studentId: result.studentId,
                  totalObtained: result.totalObtained ?? 0,
                  position: result.position ?? null,
                  examinerNote: result.examinerNote ?? null,
                  createdAt: result.createdAt ? new Date(result.createdAt) : undefined,
                },
              });

              if (result.marks?.length) {
                for (const rm of result.marks) {
                  await tx.resultMark.create({
                    data: {
                      id: rm.id, resultId: result.id, categoryId: rm.categoryId, obtained: rm.obtained,
                    },
                  });
                }
              }
            }
          }
        }
        restoredCounts.exams = backupData.exams.length;
      }

      // ── Subscriptions ──
      if (backupData.subscriptions?.length) {
        for (const sub of backupData.subscriptions) {
          await tx.subscription.create({
            data: {
              id: sub.id, madrasaId,
              plan: sub.plan || "BASIC",
              startDate: sub.startDate ? new Date(sub.startDate) : new Date(),
              endDate: sub.endDate ? new Date(sub.endDate) : null,
              amount: sub.amount ?? 0,
              status: sub.status || "ACTIVE",
              paymentMethod: sub.paymentMethod ?? null,
              paymentRef: sub.paymentRef ?? null,
              notes: sub.notes ?? null,
              createdAt: sub.createdAt ? new Date(sub.createdAt) : undefined,
              updatedAt: sub.updatedAt ? new Date(sub.updatedAt) : undefined,
            },
          });
        }
        restoredCounts.subscriptions = backupData.subscriptions.length;
      }

    }); // end transaction

    return NextResponse.json({
      success: true,
      message: "Backup restored successfully (full replace)",
      counts: restoredCounts,
    });
  } catch (error) {
    console.error("Backup POST error:", error);
    return NextResponse.json({ error: "Failed to restore backup: " + (error instanceof Error ? error.message : String(error)) }, { status: 500 });
  }
}
