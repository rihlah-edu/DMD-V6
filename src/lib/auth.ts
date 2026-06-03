import NextAuth, { type NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import { db } from "@/lib/db";
import bcrypt from "bcryptjs";

export const authOptions: NextAuthOptions = {
  providers: [
    CredentialsProvider({
      name: "credentials",
      credentials: {
        username: { label: "Username", type: "text" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        if (!credentials?.username || !credentials?.password) {
          return null;
        }

        const username = credentials.username;
        const password = credentials.password;

        // ── Handle Parent Login ──
        // Format: parent_ROLLNUMBER (e.g., parent_1525A01)
        if (username.startsWith("parent_")) {
          const rollNumberStr = username.replace("parent_", "").toUpperCase();

          // Validate roll number format: DDYY + 1 letter + 2 digits (e.g., 1525A01)
          if (!/^\d{4}[A-Z]\d{2}$/.test(rollNumberStr)) {
            return null;
          }

          // Find student by roll number
          const student = await db.student.findFirst({
            where: { rollNumber: rollNumberStr, isActive: true },
            include: {
              currentClass: { select: { id: true, name: true } },
              madrasa: { select: { id: true, name: true, address: true, phone: true, isPremium: true } },
            },
          });

          if (!student) {
            return null;
          }

          // ── Premium check: Parent access requires premium institution ──
          if (!student.madrasa?.isPremium) {
            return null;
          }

          // Verify parent password: first 3 + last 3 digits of father's phone
          const phone = student.fatherWhatsapp?.replace(/\D/g, "") || "";
          if (phone.length < 6) {
            return null;
          }
          const expectedPassword = phone.slice(0, 3) + phone.slice(-3);

          if (password !== expectedPassword) {
            return null;
          }

          // Find or create parent user for this student
          let parentUser = await db.user.findFirst({
            where: {
              role: "PARENT",
              madrasaId: student.madrasaId,
              parentChildren: {
                some: { studentId: student.id },
              },
            },
          });

          if (!parentUser) {
            // Auto-create parent user
            const parentUsername = `parent_${rollNumberStr}`;
            try {
              parentUser = await db.user.create({
                data: {
                  name: student.fatherName,
                  username: parentUsername,
                  phone: student.fatherWhatsapp || null,
                  email: null,
                  password: await bcrypt.hash(expectedPassword, 10),
                  plainPassword: expectedPassword,
                  role: "PARENT",
                  status: "APPROVED",
                  madrasaId: student.madrasaId,
                },
              });

              // Link parent to student
              await db.parentStudent.create({
                data: {
                  parentId: parentUser.id,
                  studentId: student.id,
                },
              });
            } catch {
              // Username might already exist, try finding again
              parentUser = await db.user.findFirst({
                where: {
                  role: "PARENT",
                  madrasaId: student.madrasaId,
                  parentChildren: {
                    some: { studentId: student.id },
                  },
                },
              });
              if (!parentUser) return null;
            }
          }

          return {
            id: parentUser.id,
            name: parentUser.name,
            email: parentUser.email,
            username: parentUser.username,
            phone: parentUser.phone,
            role: "PARENT",
            status: parentUser.status,
            isPremium: false,
            madrasaId: student.madrasaId,
            madrasaName: student.madrasa?.name || null,
            madrasaAddress: student.madrasa?.address || null,
            madrasaPhone: student.madrasa?.phone || null,
            madrasaIsPremium: student.madrasa?.isPremium || false,
            examinerClassIds: null,
          };
        }

        // ── Handle Mumtahin (Examiner) Login ──
        // Format: m_XXXX_YYYY (examiner username pattern)
        if (username.startsWith("m_")) {
          // Find the examiner record by username
          const examiner = await db.examiner.findUnique({
            where: { username },
            include: {
              user: true,
              classes: {
                include: {
                  class: { select: { id: true, name: true } },
                },
              },
              exam: {
                include: {
                  madrasa: { select: { id: true, name: true, address: true, phone: true, isPremium: true } },
                },
              },
            },
          });

          if (!examiner) {
            return null;
          }

          // Check if examiner is still active
          if (!examiner.isActive) {
            return null;
          }

          // Check if examiner access has expired
          const now = new Date();
          if (now > examiner.expiresAt) {
            // Auto-revoke expired examiner
            await db.examiner.update({
              where: { id: examiner.id },
              data: { isActive: false },
            });
            return null;
          }

          // Verify password
          const isPasswordValid = await bcrypt.compare(
            password,
            examiner.password
          );

          if (!isPasswordValid) {
            return null;
          }

          const mumtahinUser = examiner.user;
          const classIds = examiner.classes.map((ec) => ec.classId);

          return {
            id: mumtahinUser.id,
            name: mumtahinUser.name,
            email: mumtahinUser.email,
            username: examiner.username,
            phone: mumtahinUser.phone,
            role: "MUMTAHIN",
            status: "APPROVED",
            isPremium: false,
            madrasaId: examiner.exam.madrasaId,
            madrasaName: examiner.exam.madrasa?.name || null,
            madrasaAddress: examiner.exam.madrasa?.address || null,
            madrasaPhone: examiner.exam.madrasa?.phone || null,
            madrasaIsPremium: examiner.exam.madrasa?.isPremium || false,
            examinerClassIds: classIds,
            examinerId: examiner.id,
            examId: examiner.examId,
            expiresAt: examiner.expiresAt.toISOString(),
          };
        }

        // ── Handle Normal Login (NAZIM, USTAD, ADMIN) ──
        const user = await db.user.findUnique({
          where: { username },
          include: {
            madrasa: true,
            managedMadrasa: {
              include: {
                subscriptions: {
                  where: { status: "ACTIVE" },
                  orderBy: { createdAt: "desc" },
                  take: 1,
                },
              },
            },
          },
        });

        if (!user) {
          return null;
        }

        const isPasswordValid = await bcrypt.compare(
          credentials.password,
          user.password
        );

        if (!isPasswordValid) {
          return null;
        }

        if (user.status === "BLOCKED" || user.status === "REVOKED") {
          return null;
        }

        // ── Check subscription expiry ──
        let effectiveIsPremium = user.isPremium;
        let effectiveMadrasaIsPremium = user.madrasa?.isPremium || user.managedMadrasa?.isPremium || false;
        let subscriptionPlan = "BASIC";
        let subscriptionEndDate: string | null = null;

        if (user.role === "NAZIM" && user.managedMadrasa) {
          const activeSub = user.managedMadrasa.subscriptions?.[0];
          if (activeSub) {
            const now = new Date();
            if (activeSub.endDate && now > new Date(activeSub.endDate)) {
              // Subscription expired — downgrade
              await db.subscription.update({
                where: { id: activeSub.id },
                data: { status: "EXPIRED" },
              });
              await db.madrasa.update({
                where: { id: user.managedMadrasa.id },
                data: { isPremium: false },
              });
              await db.user.update({
                where: { id: user.id },
                data: { isPremium: false },
              });
              effectiveIsPremium = false;
              effectiveMadrasaIsPremium = false;
              subscriptionPlan = "BASIC";
            } else {
              subscriptionPlan = activeSub.plan;
              subscriptionEndDate = activeSub.endDate?.toISOString() || null;
              effectiveIsPremium = activeSub.plan === "PREMIUM";
              effectiveMadrasaIsPremium = activeSub.plan === "PREMIUM";

              // Sync isPremium if out of date
              if (user.isPremium !== effectiveIsPremium) {
                await db.user.update({
                  where: { id: user.id },
                  data: { isPremium: effectiveIsPremium },
                });
              }
              if (user.managedMadrasa.isPremium !== effectiveMadrasaIsPremium) {
                await db.madrasa.update({
                  where: { id: user.managedMadrasa.id },
                  data: { isPremium: effectiveMadrasaIsPremium },
                });
              }
            }
          } else {
            // No active subscription = BASIC
            effectiveIsPremium = false;
            effectiveMadrasaIsPremium = false;
            subscriptionPlan = "BASIC";

            if (user.isPremium) {
              await db.user.update({
                where: { id: user.id },
                data: { isPremium: false },
              });
            }
            if (user.managedMadrasa.isPremium) {
              await db.madrasa.update({
                where: { id: user.managedMadrasa.id },
                data: { isPremium: false },
              });
            }
          }
        }

        const effectiveMadrasa = user.madrasa || user.managedMadrasa;
        // Fallback: Nazim may not have direct madrasaId but is linked via managedMadrasa
        const effectiveMadrasaId = user.madrasaId || user.managedMadrasa?.id || null;

        return {
          id: user.id,
          name: user.name,
          email: user.email,
          username: user.username,
          phone: user.phone,
          role: user.role,
          status: user.status,
          isPremium: effectiveIsPremium,
          madrasaId: effectiveMadrasaId,
          madrasaName: effectiveMadrasa?.name || null,
          madrasaAddress: effectiveMadrasa?.address || null,
          madrasaPhone: effectiveMadrasa?.phone || null,
          madrasaIsPremium: effectiveMadrasaIsPremium,
          subscriptionPlan,
          subscriptionEndDate,
          examinerClassIds: null,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = (user as any).role;
        token.status = (user as any).status;
        token.isPremium = (user as any).isPremium;
        token.madrasaId = (user as any).madrasaId;
        token.madrasaName = (user as any).madrasaName;
        token.madrasaAddress = (user as any).madrasaAddress;
        token.madrasaPhone = (user as any).madrasaPhone;
        token.madrasaIsPremium = (user as any).madrasaIsPremium;
        token.username = (user as any).username;
        token.phone = (user as any).phone;
        token.examinerClassIds = (user as any).examinerClassIds || null;
        token.examinerId = (user as any).examinerId || null;
        token.examId = (user as any).examId || null;
        token.expiresAt = (user as any).expiresAt || null;
        token.subscriptionPlan = (user as any).subscriptionPlan || null;
        token.subscriptionEndDate = (user as any).subscriptionEndDate || null;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        (session.user as any).id = token.id;
        (session.user as any).role = token.role;
        (session.user as any).status = token.status;
        (session.user as any).isPremium = token.isPremium;
        (session.user as any).madrasaId = token.madrasaId;
        (session.user as any).madrasaName = token.madrasaName;
        (session.user as any).madrasaAddress = token.madrasaAddress;
        (session.user as any).madrasaPhone = token.madrasaPhone;
        (session.user as any).madrasaIsPremium = token.madrasaIsPremium;
        (session.user as any).username = token.username;
        (session.user as any).phone = token.phone;
        (session.user as any).examinerClassIds = token.examinerClassIds;
        (session.user as any).examinerId = token.examinerId;
        (session.user as any).examId = token.examId;
        (session.user as any).expiresAt = token.expiresAt;
        (session.user as any).subscriptionPlan = token.subscriptionPlan;
        (session.user as any).subscriptionEndDate = token.subscriptionEndDate;
      }
      return session;
    },
  },
  pages: {
    signIn: "/",
  },
  session: {
    strategy: "jwt",
    maxAge: 30 * 24 * 60 * 60, // 30 days
  },
  secret: process.env.NEXTAUTH_SECRET || "hifz-madrasa-secret-key-2024",
};

export default NextAuth(authOptions);
