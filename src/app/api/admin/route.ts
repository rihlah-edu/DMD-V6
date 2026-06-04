import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";
import bcrypt from "bcryptjs";

// GET /api/admin - Get all madrasas with stats
export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "غیر مجاز - پہلے لاگ ان کریں" }, { status: 401 });
    }

    if (user.role !== "ADMIN") {
      return NextResponse.json({ error: "صرف ایڈمن رسائی رکھتا ہے" }, { status: 403 });
    }

    const madrasas = await db.madrasa.findMany({
      include: {
        nazim: {
          select: {
            id: true,
            name: true,
            username: true,
            email: true,
            phone: true,
            status: true,
            isPremium: true,
            createdAt: true,
          },
        },
        _count: {
          select: {
            classes: true,
            students: true,
            users: true,
          },
        },
        subscriptions: {
          where: { status: "ACTIVE" },
          orderBy: { createdAt: "desc" },
          take: 1,
        },
      },
      orderBy: { createdAt: "desc" },
    });

    // Get additional stats
    const stats = {
      totalMadrasas: madrasas.length,
      premiumMadrasas: madrasas.filter((m) => m.isPremium).length,
      totalClasses: madrasas.reduce((sum, m) => sum + m._count.classes, 0),
      totalStudents: madrasas.reduce((sum, m) => sum + m._count.students, 0),
    };

    return NextResponse.json({ madrasas, stats });
  } catch (error) {
    console.error("Admin GET error:", error);
    return NextResponse.json({ error: "مدراسے لوڈ کرنے میں مسئلہ" }, { status: 500 });
  }
}

// PUT /api/admin - Update user/madrasa status
export async function PUT(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "غیر مجاز - پہلے لاگ ان کریں" }, { status: 401 });
    }

    if (user.role !== "ADMIN") {
      return NextResponse.json({ error: "صرف ایڈمن اسٹیٹس اپڈیٹ کر سکتا ہے" }, { status: 403 });
    }

    const body = await req.json();
    const { action } = body;

    if (!action) {
      return NextResponse.json(
        { error: "عمل ضروری ہے" },
        { status: 400 }
      );
    }

    // ═══════════════════════════════════════════════════════
    // CHANGE_ADMIN_PASSWORD - Admin changes own password
    // ═══════════════════════════════════════════════════════
    if (action === "CHANGE_ADMIN_PASSWORD") {
      const { currentPassword, newPassword } = body;

      if (!currentPassword || !newPassword) {
        return NextResponse.json(
          { error: "موجودہ اور نیا پاسورڈ دونوں ضروری ہیں" },
          { status: 400 }
        );
      }

      if (newPassword.length < 6) {
        return NextResponse.json(
          { error: "نیا پاسورڈ کم از کم 6 حروف کا ہونا چاہیے" },
          { status: 400 }
        );
      }

      // Verify current password
      const adminUser = await db.user.findUnique({
        where: { id: user.id },
      });

      if (!adminUser) {
        return NextResponse.json({ error: "ایڈمن یوزر نہیں ملا" }, { status: 404 });
      }

      const isCurrentValid = await bcrypt.compare(currentPassword, adminUser.password);
      if (!isCurrentValid) {
        return NextResponse.json(
          { error: "موجودہ پاسورڈ غلط ہے" },
          { status: 400 }
        );
      }

      const hashedPassword = await bcrypt.hash(newPassword, 10);
      await db.user.update({
        where: { id: user.id },
        data: { password: hashedPassword },
      });

      return NextResponse.json({
        message: "ایڈمن پاسورڈ کامیابی سے تبدیل ہو گیا",
        action,
      });
    }

    // ═══════════════════════════════════════════════════════
    // CHANGE_ADMIN_USERNAME - Admin changes own username
    // ═══════════════════════════════════════════════════════
    if (action === "CHANGE_ADMIN_USERNAME") {
      const { currentPassword, newUsername } = body;

      if (!currentPassword || !newUsername) {
        return NextResponse.json(
          { error: "موجودہ پاسورڈ اور نیا یوزر نیم دونوں ضروری ہیں" },
          { status: 400 }
        );
      }

      if (!/^[a-zA-Z0-9_]{3,30}$/.test(newUsername)) {
        return NextResponse.json(
          { error: "یوزر نیم صرف انگریزی حروف، نمبرز اور انڈر سکور (3-30) پر مشتمل ہو" },
          { status: 400 }
        );
      }

      // Verify current password
      const adminUser = await db.user.findUnique({
        where: { id: user.id },
      });

      if (!adminUser) {
        return NextResponse.json({ error: "ایڈمن یوزر نہیں ملا" }, { status: 404 });
      }

      const isCurrentValid = await bcrypt.compare(currentPassword, adminUser.password);
      if (!isCurrentValid) {
        return NextResponse.json(
          { error: "موجودہ پاسورڈ غلط ہے" },
          { status: 400 }
        );
      }

      // Check if new username is already taken
      const existingUser = await db.user.findUnique({
        where: { username: newUsername },
      });

      if (existingUser) {
        return NextResponse.json(
          { error: "یہ یوزر نیم پہلے سے استعمال میں ہے" },
          { status: 400 }
        );
      }

      await db.user.update({
        where: { id: user.id },
        data: { username: newUsername },
      });

      return NextResponse.json({
        message: "یوزر نیم کامیابی سے تبدیل ہو گیا",
        action,
        newUsername,
      });
    }

    // ═══════════════════════════════════════════════════════
    // RESET_INSTITUTION_PIN - Reset institution 4-digit PIN
    // ═══════════════════════════════════════════════════════
    if (action === "RESET_INSTITUTION_PIN") {
      const { madrasaId, newPin } = body;

      if (!madrasaId || !newPin) {
        return NextResponse.json(
          { error: "ادارے کا ID اور نیا پاسورڈ ضروری ہیں" },
          { status: 400 }
        );
      }

      if (!/^\d{4}$/.test(newPin)) {
        return NextResponse.json(
          { error: "ادارے کا پاسورڈ بالکل 4 ہندسوں پر مشتمل ہونا چاہیے" },
          { status: 400 }
        );
      }

      const madrasa = await db.madrasa.findUnique({
        where: { id: madrasaId },
      });

      if (!madrasa) {
        return NextResponse.json({ error: "ادارہ نہیں ملا" }, { status: 404 });
      }

      const hashedPin = await bcrypt.hash(newPin, 10);
      await db.madrasa.update({
        where: { id: madrasaId },
        data: { madrasaPassword: hashedPin },
      });

      return NextResponse.json({
        message: "ادارے کا پاسورڈ ری سیٹ ہو گیا",
        action,
        madrasaId,
      });
    }

    // ═══════════════════════════════════════════════════════
    // RESET_NAZIM_PASSWORD - Reset a Nazim's personal password
    // ═══════════════════════════════════════════════════════
    if (action === "RESET_NAZIM_PASSWORD") {
      const { nazimId, newPassword } = body;

      if (!nazimId || !newPassword) {
        return NextResponse.json(
          { error: "ناظم ID اور نیا پاسورڈ ضروری ہیں" },
          { status: 400 }
        );
      }

      if (newPassword.length < 6) {
        return NextResponse.json(
          { error: "پاسورڈ کم از کم 6 حروف کا ہونا چاہیے" },
          { status: 400 }
        );
      }

      const nazimUser = await db.user.findUnique({
        where: { id: nazimId },
      });

      if (!nazimUser) {
        return NextResponse.json({ error: "ناظم نہیں ملا" }, { status: 404 });
      }

      const hashedPassword = await bcrypt.hash(newPassword, 10);
      await db.user.update({
        where: { id: nazimId },
        data: { password: hashedPassword },
      });

      return NextResponse.json({
        message: "ناظم کا پاسورڈ ری سیٹ ہو گیا",
        action,
        nazimId,
      });
    }

    const { userId } = body;

    if (!userId) {
      return NextResponse.json(
        { error: "یوزر ID ضروری ہے" },
        { status: 400 }
      );
    }

    const targetUser = await db.user.findUnique({
      where: { id: userId },
      include: { managedMadrasa: true },
    });

    if (!targetUser) {
      return NextResponse.json({ error: "یوزر نہیں ملا" }, { status: 404 });
    }

    // DELETE action: remove the user, madrasa, and all associated records
    if (action === "DELETE") {
      const madrasaId = targetUser.managedMadrasa?.id;

      await db.$transaction(async (tx) => {
        if (madrasaId) {
          // 1. Get all exam IDs for this madrasa
          const exams = await tx.exam.findMany({
            where: { madrasaId },
            select: { id: true },
          });
          const examIds = exams.map((e) => e.id);

          // 2. Get all class IDs for this madrasa
          const classes = await tx.class.findMany({
            where: { madrasaId },
            select: { id: true },
          });
          const classIds = classes.map((c) => c.id);

          // 3. Get all student IDs for this madrasa
          const students = await tx.student.findMany({
            where: { madrasaId },
            select: { id: true },
          });
          const studentIds = students.map((s) => s.id);

          // 4. Delete results and result marks
          if (examIds.length > 0) {
            const results = await tx.result.findMany({
              where: { examId: { in: examIds } },
              select: { id: true },
            });
            const resultIds = results.map((r) => r.id);
            if (resultIds.length > 0) {
              await tx.resultMark.deleteMany({
                where: { resultId: { in: resultIds } },
              });
              await tx.result.deleteMany({
                where: { id: { in: resultIds } },
              });
            }
          }

          // 5. Delete exam-related records
          if (examIds.length > 0) {
            const examExaminers = await tx.examiner.findMany({
              where: { examId: { in: examIds } },
              select: { id: true },
            });
            const examinerIds = examExaminers.map((e) => e.id);
            if (examinerIds.length > 0) {
              await tx.examinerClass.deleteMany({
                where: { examinerId: { in: examinerIds } },
              });
              await tx.examiner.deleteMany({
                where: { id: { in: examinerIds } },
              });
            }
            await tx.examCategory.deleteMany({
              where: { examId: { in: examIds } },
            });
            await tx.examClass.deleteMany({
              where: { examId: { in: examIds } },
            });
            await tx.exam.deleteMany({
              where: { id: { in: examIds } },
            });
          }

          // 6. Delete diary and manzil entries
          if (studentIds.length > 0) {
            const diaries = await tx.diary.findMany({
              where: { studentId: { in: studentIds } },
              select: { id: true },
            });
            const diaryIds = diaries.map((d) => d.id);
            if (diaryIds.length > 0) {
              await tx.manzilEntry.deleteMany({
                where: { diaryId: { in: diaryIds } },
              });
              await tx.diary.deleteMany({
                where: { id: { in: diaryIds } },
              });
            }
          }

          // 7. Delete attendance
          if (studentIds.length > 0) {
            await tx.attendance.deleteMany({
              where: { studentId: { in: studentIds } },
            });
          }

          // 8. Delete class histories, parent-student links
          if (studentIds.length > 0) {
            await tx.classHistory.deleteMany({
              where: { studentId: { in: studentIds } },
            });
            await tx.parentStudent.deleteMany({
              where: { studentId: { in: studentIds } },
            });
          }

          // 9. Delete students
          await tx.student.deleteMany({
            where: { madrasaId },
          });

          // 10. Delete class-teacher associations and classes
          if (classIds.length > 0) {
            await tx.classTeacher.deleteMany({
              where: { classId: { in: classIds } },
            });
            await tx.class.deleteMany({
              where: { id: { in: classIds } },
            });
          }

          // 11. Delete all other users (USTAD, PARENT) belonging to this madrasa
          // First delete parent-student links where parent belongs to this madrasa
          const otherUsers = await tx.user.findMany({
            where: {
              madrasaId,
              id: { not: userId }, // Exclude the NAZIM (deleted separately)
            },
            select: { id: true },
          });
          const otherUserIds = otherUsers.map((u) => u.id);

          if (otherUserIds.length > 0) {
            // Delete parent-student links for these users
            await tx.parentStudent.deleteMany({
              where: { parentId: { in: otherUserIds } },
            });
            // Delete class-teacher assignments for these users
            await tx.classTeacher.deleteMany({
              where: { teacherId: { in: otherUserIds } },
            });
            // Delete examiner records for these users
            const userExaminers = await tx.examiner.findMany({
              where: { userId: { in: otherUserIds } },
              select: { id: true },
            });
            if (userExaminers.length > 0) {
              const ueIds = userExaminers.map((e) => e.id);
              await tx.examinerClass.deleteMany({
                where: { examinerId: { in: ueIds } },
              });
              await tx.examiner.deleteMany({
                where: { id: { in: ueIds } },
              });
            }
            // Delete diary entries by these users
            await tx.diary.deleteMany({
              where: { ustadId: { in: otherUserIds } },
            });
            // Now delete the users
            await tx.user.deleteMany({
              where: { id: { in: otherUserIds } },
            });
          }

          // 12. Delete holidays, backups, subscriptions, announcements
          await tx.holiday.deleteMany({ where: { madrasaId } });
          await tx.backup.deleteMany({ where: { madrasaId } });
          await tx.subscription.deleteMany({ where: { madrasaId } });
          await tx.announcement.deleteMany({ where: { madrasaId } });

          // 13. Delete the madrasa
          await tx.madrasa.delete({
            where: { id: madrasaId },
          });
        }

        // 14. Delete the NAZIM user
        await tx.user.delete({
          where: { id: userId },
        });
      });

      return NextResponse.json({
        message: "ادارہ اور اس کے تمام ریکارڈز کامیابی سے حذف ہو گئے",
        userId,
        action,
        deleted: true,
      });
    }

    // RESET_PASSWORD action: admin resets password after verifying phone number
    if (action === "RESET_PASSWORD") {
      const { newPassword, verifiedPhone } = body;

      if (!newPassword) {
        return NextResponse.json(
          { error: "نیا پاسورڈ ضروری ہے" },
          { status: 400 }
        );
      }

      if (newPassword.length < 6) {
        return NextResponse.json(
          { error: "پاسورڈ کم از کم 6 حروف کا ہونا چاہیے" },
          { status: 400 }
        );
      }

      // Verify that the phone number matches
      if (verifiedPhone && targetUser.phone !== verifiedPhone) {
        return NextResponse.json(
          { error: "فون نمبر میل نہیں کھاتا۔ تصدیق ناکام۔" },
          { status: 400 }
        );
      }

      const hashedPassword = await bcrypt.hash(newPassword, 10);
      await db.user.update({
        where: { id: userId },
        data: { password: hashedPassword },
      });

      return NextResponse.json({
        message: "پاسورڈ کامیابی سے ری سیٹ ہو گیا",
        userId,
        action,
      });
    }

    // ═══════════════════════════════════════════════════════
    // APPROVE - Approve nazim + create BASIC plan + 7-day PREMIUM trial
    // ═══════════════════════════════════════════════════════
    if (action === "APPROVE") {
      const now = new Date();
      const trialEnd = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

      // Update user status
      await db.user.update({
        where: { id: userId },
        data: { status: "APPROVED", isPremium: true },
      });

      // Update madrasa
      if (targetUser.managedMadrasa) {
        await db.madrasa.update({
          where: { id: targetUser.managedMadrasa.id },
          data: {
            isPremium: true,
            approvedAt: targetUser.managedMadrasa.approvedAt || now,
            subscriptionChangedAt: now,
          },
        });

        // Cancel any existing active subscriptions
        await db.subscription.updateMany({
          where: { madrasaId: targetUser.managedMadrasa.id, status: "ACTIVE" },
          data: { status: "CANCELLED" },
        });

        // Create 7-day PREMIUM trial subscription
        await db.subscription.create({
          data: {
            madrasaId: targetUser.managedMadrasa.id,
            plan: "PREMIUM",
            startDate: now,
            endDate: trialEnd,
            amount: 0,
            paymentMethod: "TRIAL",
            notes: "7 روزہ پریمیم ٹرائل — منظوری کے ساتھ",
            status: "ACTIVE",
          },
        });
      }

      return NextResponse.json({
        message: "منظور کامیاب + 7 روزہ پریمیم ٹرائل شروع",
        userId,
        action,
        newStatus: "APPROVED",
      });
    }

    // ═══════════════════════════════════════════════════════
    // BLOCK (نامنظور) - Block access
    // ═══════════════════════════════════════════════════════
    if (action === "BLOCK") {
      await db.user.update({
        where: { id: userId },
        data: { status: "BLOCKED", isPremium: false },
      });

      if (targetUser.managedMadrasa) {
        await db.madrasa.update({
          where: { id: targetUser.managedMadrasa.id },
          data: { isPremium: false, subscriptionChangedAt: new Date() },
        });
        // Cancel active subscriptions
        await db.subscription.updateMany({
          where: { madrasaId: targetUser.managedMadrasa.id, status: "ACTIVE" },
          data: { status: "CANCELLED" },
        });
      }

      return NextResponse.json({
        message: "رسائی ختم کر دی گئی",
        userId,
        action,
        newStatus: "BLOCKED",
      });
    }

    return NextResponse.json({ error: "غلط عمل" }, { status: 400 });
  } catch (error) {
    console.error("Admin PUT error:", error);
    return NextResponse.json({ error: "اسٹیٹس اپڈیٹ کرنے میں مسئلہ" }, { status: 500 });
  }
}
