/**
 * ═══════════════════════════════════════════════════════════════════
 *  ڈیجیٹل مکتب ڈائری — Database Seed Script
 * ═══════════════════════════════════════════════════════════════════
 *
 *  Run:  bunx tsx prisma/seed.ts
 *        (or: bun run db:seed)
 *
 *  This script safely seeds the database with:
 *    1. ADMIN user  →  username: admin  |  password: admin123
 *    2. TEST NAZIM + Madrasa  →  username: testnazim  |  password: test1234
 *    3. All 114 Surahs (Quran data)
 *    4. All 30 Parahs (Quran data)
 *
 *  It is idempotent — running multiple times won't create duplicates.
 * ═══════════════════════════════════════════════════════════════════
 */

import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

// ─── Admin Credentials ─────────────────────────────────────────
const ADMIN_USERNAME = "admin";
const ADMIN_PASSWORD = "admin123";
const ADMIN_NAME = "ایڈمن";

// ─── Test Nazim Credentials ──────────────────────────────────────
const TEST_NAZIM_USERNAME = "testnazim";
const TEST_NAZIM_PASSWORD = "test1234";
const TEST_NAZIM_NAME = "ٹیسٹ ناظم";
const TEST_MADRASA_NAME = "مدرسہ تجربہ";
const TEST_MADRASA_USERNAME = "testmadrasa";
const TEST_MADRASA_PASSWORD = "1234";

// ─── 114 Surahs ────────────────────────────────────────────────
const SURAH_DATA = [
  { id: 1, nameUrdu: "الفاتحہ", nameArabic: "الفاتحة", totalAyat: 7 },
  { id: 2, nameUrdu: "البقرہ", nameArabic: "البقرة", totalAyat: 286 },
  { id: 3, nameUrdu: "آل عمران", nameArabic: "آل عمران", totalAyat: 200 },
  { id: 4, nameUrdu: "النساء", nameArabic: "النساء", totalAyat: 176 },
  { id: 5, nameUrdu: "المائدہ", nameArabic: "المائدة", totalAyat: 120 },
  { id: 6, nameUrdu: "الانعام", nameArabic: "الأنعام", totalAyat: 165 },
  { id: 7, nameUrdu: "الاعراف", nameArabic: "الأعراف", totalAyat: 206 },
  { id: 8, nameUrdu: "الانفال", nameArabic: "الأنفال", totalAyat: 75 },
  { id: 9, nameUrdu: "التوبہ", nameArabic: "التوبة", totalAyat: 129 },
  { id: 10, nameUrdu: "یونس", nameArabic: "يونس", totalAyat: 109 },
  { id: 11, nameUrdu: "ہود", nameArabic: "هود", totalAyat: 123 },
  { id: 12, nameUrdu: "یوسف", nameArabic: "يوسف", totalAyat: 111 },
  { id: 13, nameUrdu: "الرعد", nameArabic: "الرعد", totalAyat: 43 },
  { id: 14, nameUrdu: "ابراہیم", nameArabic: "إبراهيم", totalAyat: 52 },
  { id: 15, nameUrdu: "الحجر", nameArabic: "الحجر", totalAyat: 99 },
  { id: 16, nameUrdu: "النحل", nameArabic: "النحل", totalAyat: 128 },
  { id: 17, nameUrdu: "الاسراء", nameArabic: "الإسراء", totalAyat: 111 },
  { id: 18, nameUrdu: "الکہف", nameArabic: "الكهف", totalAyat: 110 },
  { id: 19, nameUrdu: "مریم", nameArabic: "مريم", totalAyat: 98 },
  { id: 20, nameUrdu: "طہ", nameArabic: "طه", totalAyat: 135 },
  { id: 21, nameUrdu: "الانبیاء", nameArabic: "الأنبياء", totalAyat: 112 },
  { id: 22, nameUrdu: "الحج", nameArabic: "الحج", totalAyat: 78 },
  { id: 23, nameUrdu: "المومنون", nameArabic: "المؤمنون", totalAyat: 118 },
  { id: 24, nameUrdu: "النور", nameArabic: "النور", totalAyat: 64 },
  { id: 25, nameUrdu: "الفرقان", nameArabic: "الفرقان", totalAyat: 77 },
  { id: 26, nameUrdu: "الشعراء", nameArabic: "الشعراء", totalAyat: 227 },
  { id: 27, nameUrdu: "النمل", nameArabic: "النمل", totalAyat: 93 },
  { id: 28, nameUrdu: "القصص", nameArabic: "القصص", totalAyat: 88 },
  { id: 29, nameUrdu: "العنکبوت", nameArabic: "العنكبوت", totalAyat: 69 },
  { id: 30, nameUrdu: "الروم", nameArabic: "الروم", totalAyat: 60 },
  { id: 31, nameUrdu: "لقمان", nameArabic: "لقمان", totalAyat: 34 },
  { id: 32, nameUrdu: "السجدہ", nameArabic: "السجدة", totalAyat: 30 },
  { id: 33, nameUrdu: "الاحزاب", nameArabic: "الأحزاب", totalAyat: 73 },
  { id: 34, nameUrdu: "سبا", nameArabic: "سبأ", totalAyat: 54 },
  { id: 35, nameUrdu: "فاطر", nameArabic: "فاطر", totalAyat: 45 },
  { id: 36, nameUrdu: "یٰسٓ", nameArabic: "يس", totalAyat: 83 },
  { id: 37, nameUrdu: "الصافات", nameArabic: "الصافات", totalAyat: 182 },
  { id: 38, nameUrdu: "صٓ", nameArabic: "ص", totalAyat: 88 },
  { id: 39, nameUrdu: "الزمر", nameArabic: "الزمر", totalAyat: 75 },
  { id: 40, nameUrdu: "غافر", nameArabic: "غافر", totalAyat: 85 },
  { id: 41, nameUrdu: "فصلت", nameArabic: "فصلت", totalAyat: 54 },
  { id: 42, nameUrdu: "الشوریٰ", nameArabic: "الشورى", totalAyat: 53 },
  { id: 43, nameUrdu: "الزخرف", nameArabic: "الزخرف", totalAyat: 89 },
  { id: 44, nameUrdu: "الدخان", nameArabic: "الدخان", totalAyat: 59 },
  { id: 45, nameUrdu: "الجاثیہ", nameArabic: "الجاثية", totalAyat: 37 },
  { id: 46, nameUrdu: "الاحقاف", nameArabic: "الأحقاف", totalAyat: 35 },
  { id: 47, nameUrdu: "محمد", nameArabic: "محمد", totalAyat: 38 },
  { id: 48, nameUrdu: "الفتح", nameArabic: "الفتح", totalAyat: 29 },
  { id: 49, nameUrdu: "الحجرات", nameArabic: "الحجرات", totalAyat: 18 },
  { id: 50, nameUrdu: "قٓ", nameArabic: "ق", totalAyat: 45 },
  { id: 51, nameUrdu: "الذاریات", nameArabic: "الذاريات", totalAyat: 60 },
  { id: 52, nameUrdu: "الطور", nameArabic: "الطور", totalAyat: 49 },
  { id: 53, nameUrdu: "النجم", nameArabic: "النجم", totalAyat: 62 },
  { id: 54, nameUrdu: "القمر", nameArabic: "القمر", totalAyat: 55 },
  { id: 55, nameUrdu: "الرحمٰن", nameArabic: "الرحمن", totalAyat: 78 },
  { id: 56, nameUrdu: "الواقعہ", nameArabic: "الواقعة", totalAyat: 96 },
  { id: 57, nameUrdu: "الحدید", nameArabic: "الحديد", totalAyat: 29 },
  { id: 58, nameUrdu: "المجادلہ", nameArabic: "المجادلة", totalAyat: 22 },
  { id: 59, nameUrdu: "الحشر", nameArabic: "الحشر", totalAyat: 24 },
  { id: 60, nameUrdu: "الممتحنہ", nameArabic: "الممتحنة", totalAyat: 13 },
  { id: 61, nameUrdu: "الصف", nameArabic: "الصف", totalAyat: 14 },
  { id: 62, nameUrdu: "الجمعہ", nameArabic: "الجمعة", totalAyat: 11 },
  { id: 63, nameUrdu: "المنافقون", nameArabic: "المنافقون", totalAyat: 11 },
  { id: 64, nameUrdu: "التغابن", nameArabic: "التغابن", totalAyat: 18 },
  { id: 65, nameUrdu: "الطلاق", nameArabic: "الطلاق", totalAyat: 12 },
  { id: 66, nameUrdu: "التحریم", nameArabic: "التحريم", totalAyat: 12 },
  { id: 67, nameUrdu: "الملک", nameArabic: "الملك", totalAyat: 30 },
  { id: 68, nameUrdu: "القلم", nameArabic: "القلم", totalAyat: 52 },
  { id: 69, nameUrdu: "الحاقہ", nameArabic: "الحاقة", totalAyat: 52 },
  { id: 70, nameUrdu: "المعارج", nameArabic: "المعارج", totalAyat: 44 },
  { id: 71, nameUrdu: "نوح", nameArabic: "نوح", totalAyat: 28 },
  { id: 72, nameUrdu: "الجن", nameArabic: "الجن", totalAyat: 28 },
  { id: 73, nameUrdu: "المزمل", nameArabic: "المزمل", totalAyat: 20 },
  { id: 74, nameUrdu: "المدثر", nameArabic: "المدثر", totalAyat: 56 },
  { id: 75, nameUrdu: "القیامہ", nameArabic: "القيامة", totalAyat: 40 },
  { id: 76, nameUrdu: "الانسان", nameArabic: "الإنسان", totalAyat: 31 },
  { id: 77, nameUrdu: "المرسلات", nameArabic: "المرسلات", totalAyat: 50 },
  { id: 78, nameUrdu: "النبا", nameArabic: "النبأ", totalAyat: 40 },
  { id: 79, nameUrdu: "النازعات", nameArabic: "النازعات", totalAyat: 46 },
  { id: 80, nameUrdu: "عبس", nameArabic: "عبس", totalAyat: 42 },
  { id: 81, nameUrdu: "التکویر", nameArabic: "التكوير", totalAyat: 29 },
  { id: 82, nameUrdu: "الانفطار", nameArabic: "الانفطار", totalAyat: 19 },
  { id: 83, nameUrdu: "المطففین", nameArabic: "المطففين", totalAyat: 36 },
  { id: 84, nameUrdu: "الانشقاق", nameArabic: "الانشقاق", totalAyat: 25 },
  { id: 85, nameUrdu: "البروج", nameArabic: "البروج", totalAyat: 22 },
  { id: 86, nameUrdu: "الطارق", nameArabic: "الطارق", totalAyat: 17 },
  { id: 87, nameUrdu: "الاعلیٰ", nameArabic: "الأعلى", totalAyat: 19 },
  { id: 88, nameUrdu: "الغاشیہ", nameArabic: "الغاشية", totalAyat: 26 },
  { id: 89, nameUrdu: "الفجر", nameArabic: "الفجر", totalAyat: 30 },
  { id: 90, nameUrdu: "البلد", nameArabic: "البلد", totalAyat: 20 },
  { id: 91, nameUrdu: "الشمس", nameArabic: "الشمس", totalAyat: 15 },
  { id: 92, nameUrdu: "اللیل", nameArabic: "الليل", totalAyat: 21 },
  { id: 93, nameUrdu: "الضحیٰ", nameArabic: "الضحى", totalAyat: 11 },
  { id: 94, nameUrdu: "الشرح", nameArabic: "الشرح", totalAyat: 8 },
  { id: 95, nameUrdu: "التین", nameArabic: "التين", totalAyat: 8 },
  { id: 96, nameUrdu: "العلق", nameArabic: "العلق", totalAyat: 19 },
  { id: 97, nameUrdu: "القدر", nameArabic: "القدر", totalAyat: 5 },
  { id: 98, nameUrdu: "البینہ", nameArabic: "البينة", totalAyat: 8 },
  { id: 99, nameUrdu: "الزلزلہ", nameArabic: "الزلزلة", totalAyat: 8 },
  { id: 100, nameUrdu: "العادیات", nameArabic: "العاديات", totalAyat: 11 },
  { id: 101, nameUrdu: "القارعہ", nameArabic: "القارعة", totalAyat: 11 },
  { id: 102, nameUrdu: "التکاثر", nameArabic: "التكاثر", totalAyat: 8 },
  { id: 103, nameUrdu: "العصر", nameArabic: "العصر", totalAyat: 3 },
  { id: 104, nameUrdu: "الہمزہ", nameArabic: "الهمزة", totalAyat: 9 },
  { id: 105, nameUrdu: "الفیل", nameArabic: "الفيل", totalAyat: 5 },
  { id: 106, nameUrdu: "قریش", nameArabic: "قريش", totalAyat: 4 },
  { id: 107, nameUrdu: "الماعون", nameArabic: "الماعون", totalAyat: 7 },
  { id: 108, nameUrdu: "الکوثر", nameArabic: "الكوثر", totalAyat: 3 },
  { id: 109, nameUrdu: "الکافرون", nameArabic: "الكافرون", totalAyat: 6 },
  { id: 110, nameUrdu: "النصر", nameArabic: "النصر", totalAyat: 3 },
  { id: 111, nameUrdu: "المسد", nameArabic: "المسد", totalAyat: 5 },
  { id: 112, nameUrdu: "الاخلاص", nameArabic: "الإخلاص", totalAyat: 4 },
  { id: 113, nameUrdu: "الفلق", nameArabic: "الفلق", totalAyat: 5 },
  { id: 114, nameUrdu: "الناس", nameArabic: "الناس", totalAyat: 6 },
];

// ─── 30 Parahs ─────────────────────────────────────────────────
const PARAH_DATA = [
  { id: 1, name: "الم", startSurahId: 1, startAyat: 1, endSurahId: 2, endAyat: 141 },
  { id: 2, name: "سَیَقُولُ", startSurahId: 2, startAyat: 142, endSurahId: 2, endAyat: 252 },
  { id: 3, name: "تِلْکَ الرُّسُلُ", startSurahId: 2, startAyat: 253, endSurahId: 3, endAyat: 92 },
  { id: 4, name: "لَنْ تَنَالُوا", startSurahId: 3, startAyat: 93, endSurahId: 4, endAyat: 23 },
  { id: 5, name: "وَالْمُحْصَنَاتُ", startSurahId: 4, startAyat: 24, endSurahId: 4, endAyat: 147 },
  { id: 6, name: "لَا یُحِبُّ اللہُ", startSurahId: 4, startAyat: 148, endSurahId: 5, endAyat: 81 },
  { id: 7, name: "وَاِذَا سَمِعُوا", startSurahId: 5, startAyat: 82, endSurahId: 6, endAyat: 110 },
  { id: 8, name: "وَلَوْ اَنَّنَا", startSurahId: 6, startAyat: 111, endSurahId: 7, endAyat: 87 },
  { id: 9, name: "قَالَ الْمَلَاُ", startSurahId: 7, startAyat: 88, endSurahId: 8, endAyat: 40 },
  { id: 10, name: "وَاعْلَمُوا", startSurahId: 8, startAyat: 41, endSurahId: 9, endAyat: 92 },
  { id: 11, name: "یَعْتَذِرُوْنَ", startSurahId: 9, startAyat: 93, endSurahId: 11, endAyat: 5 },
  { id: 12, name: "وَمَا مِنْ دَآبَّۃٍ", startSurahId: 11, startAyat: 6, endSurahId: 12, endAyat: 52 },
  { id: 13, name: "وَمَآ اُبَرِّئُ", startSurahId: 12, startAyat: 53, endSurahId: 14, endAyat: 52 },
  { id: 14, name: "رُبَمَا", startSurahId: 15, startAyat: 1, endSurahId: 16, endAyat: 128 },
  { id: 15, name: "سُبْحٰنَ الَّذِیْ", startSurahId: 17, startAyat: 1, endSurahId: 18, endAyat: 74 },
  { id: 16, name: "قَالَ اَلَمْ", startSurahId: 18, startAyat: 75, endSurahId: 20, endAyat: 135 },
  { id: 17, name: "اِقْتَرَبَ", startSurahId: 21, startAyat: 1, endSurahId: 22, endAyat: 78 },
  { id: 18, name: "قَدْ اَفْلَحَ", startSurahId: 23, startAyat: 1, endSurahId: 25, endAyat: 20 },
  { id: 19, name: "وَقَالَ الَّذِیْنَ", startSurahId: 25, startAyat: 21, endSurahId: 27, endAyat: 55 },
  { id: 20, name: "اَمَّنْ خَلَقَ", startSurahId: 27, startAyat: 56, endSurahId: 29, endAyat: 45 },
  { id: 21, name: "اُتْلُ مَا اُوْحِیَ", startSurahId: 29, startAyat: 46, endSurahId: 33, endAyat: 30 },
  { id: 22, name: "وَمَنْ یَّقْنُتْ", startSurahId: 33, startAyat: 31, endSurahId: 36, endAyat: 27 },
  { id: 23, name: "وَمَالِیَ", startSurahId: 36, startAyat: 28, endSurahId: 39, endAyat: 31 },
  { id: 24, name: "فَمَنْ اَظْلَمُ", startSurahId: 39, startAyat: 32, endSurahId: 41, endAyat: 46 },
  { id: 25, name: "اِلَیْہِ یُرَدُّ", startSurahId: 41, startAyat: 47, endSurahId: 45, endAyat: 37 },
  { id: 26, name: "حٰم", startSurahId: 46, startAyat: 1, endSurahId: 51, endAyat: 30 },
  { id: 27, name: "قَالَ فَمَا خَطْبُکُمْ", startSurahId: 51, startAyat: 31, endSurahId: 57, endAyat: 29 },
  { id: 28, name: "قَدْ سَمِعَ اللہُ", startSurahId: 58, startAyat: 1, endSurahId: 66, endAyat: 12 },
  { id: 29, name: "تَبٰرَکَ الَّذِیْ", startSurahId: 67, startAyat: 1, endSurahId: 77, endAyat: 50 },
  { id: 30, name: "عَمَّ", startSurahId: 78, startAyat: 1, endSurahId: 114, endAyat: 6 },
];

// ═══════════════════════════════════════════════════════════════════
//  MAIN SEED FUNCTION
// ═══════════════════════════════════════════════════════════════════
async function main() {
  console.log("\n🌱 ڈیجیٹل مکتب ڈائری — Seed Script");
  console.log("═══════════════════════════════════════\n");

  // ── 1. Create / Update ADMIN User ────────────────────────────
  console.log("👤 Checking ADMIN user...");
  const existingAdmin = await prisma.user.findUnique({
    where: { username: ADMIN_USERNAME },
  });

  const hashedPassword = await bcrypt.hash(ADMIN_PASSWORD, 10);

  if (existingAdmin) {
    // Update existing admin to ensure credentials are correct
    await prisma.user.update({
      where: { id: existingAdmin.id },
      data: {
        name: ADMIN_NAME,
        password: hashedPassword,
        plainPassword: ADMIN_PASSWORD,
        role: "ADMIN",
        status: "APPROVED",
      },
    });
    console.log(`   ✅ ADMIN user updated → username: "${ADMIN_USERNAME}" | password: "${ADMIN_PASSWORD}"`);
  } else {
    await prisma.user.create({
      data: {
        name: ADMIN_NAME,
        username: ADMIN_USERNAME,
        password: hashedPassword,
        plainPassword: ADMIN_PASSWORD,
        role: "ADMIN",
        status: "APPROVED",
      },
    });
    console.log(`   ✅ ADMIN user created → username: "${ADMIN_USERNAME}" | password: "${ADMIN_PASSWORD}"`);
  }

  // ── 2. Create / Update TEST NAZIM + Madrasa ──────────────────
  console.log("\n👤 Checking TEST NAZIM user...");
  const existingTestNazim = await prisma.user.findUnique({
    where: { username: TEST_NAZIM_USERNAME },
  });

  const testNazimHashedPw = await bcrypt.hash(TEST_NAZIM_PASSWORD, 10);
  const testMadrasaHashedPw = await bcrypt.hash(TEST_MADRASA_PASSWORD, 10);

  if (existingTestNazim) {
    // Update existing test nazim
    await prisma.user.update({
      where: { id: existingTestNazim.id },
      data: {
        name: TEST_NAZIM_NAME,
        password: testNazimHashedPw,
        plainPassword: TEST_NAZIM_PASSWORD,
        role: "NAZIM",
        status: "APPROVED",
        isPremium: true,
      },
    });
    // Find the managed madrasa via nazimId relation
    const managedMadrasa = await prisma.madrasa.findFirst({
      where: { nazimId: existingTestNazim.id },
    });
    if (managedMadrasa) {
      await prisma.madrasa.update({
        where: { id: managedMadrasa.id },
        data: {
          name: TEST_MADRASA_NAME,
          madrasaUsername: TEST_MADRASA_USERNAME,
          madrasaPassword: testMadrasaHashedPw,
          isPremium: true,
        },
      });
      // Ensure active PREMIUM subscription exists
      const existingSub = await prisma.subscription.findFirst({
        where: { madrasaId: managedMadrasa.id, status: "ACTIVE" },
      });
      if (!existingSub) {
        await prisma.subscription.create({
          data: {
            madrasaId: managedMadrasa.id,
            plan: "PREMIUM",
            status: "ACTIVE",
            startDate: new Date("2024-01-01"),
            endDate: new Date("2030-12-31"),
          },
        });
        console.log(`   ✅ PREMIUM subscription created (expires 2030-12-31)`);
      } else if (existingSub.plan !== "PREMIUM") {
        await prisma.subscription.update({
          where: { id: existingSub.id },
          data: { plan: "PREMIUM", endDate: new Date("2030-12-31") },
        });
        console.log(`   ✅ Subscription upgraded to PREMIUM`);
      }
    }
    console.log(`   ✅ TEST NAZIM updated → username: "${TEST_NAZIM_USERNAME}" | password: "${TEST_NAZIM_PASSWORD}"`);
  } else {
    // Create test nazim first, then madrasa (nazimId is required)
    const testNazimUser = await prisma.user.create({
      data: {
        name: TEST_NAZIM_NAME,
        username: TEST_NAZIM_USERNAME,
        password: testNazimHashedPw,
        plainPassword: TEST_NAZIM_PASSWORD,
        role: "NAZIM",
        status: "APPROVED",
        isPremium: true,
      },
    });
    const testMadrasa = await prisma.madrasa.create({
      data: {
        name: TEST_MADRASA_NAME,
        nazimId: testNazimUser.id,
        madrasaUsername: TEST_MADRASA_USERNAME,
        madrasaPassword: testMadrasaHashedPw,
        isPremium: true,
      },
    });
    // Create active PREMIUM subscription
    await prisma.subscription.create({
      data: {
        madrasaId: testMadrasa.id,
        plan: "PREMIUM",
        status: "ACTIVE",
        startDate: new Date("2024-01-01"),
        endDate: new Date("2030-12-31"),
      },
    });
    // Update nazim to link with madrasa
    await prisma.user.update({
      where: { id: testNazimUser.id },
      data: {
        madrasaId: testMadrasa.id,
      },
    });
    console.log(`   ✅ TEST NAZIM created → username: "${TEST_NAZIM_USERNAME}" | password: "${TEST_NAZIM_PASSWORD}"`);
    console.log(`   ✅ TEST MADRASA created → username: "${TEST_MADRASA_USERNAME}" | PIN: "${TEST_MADRASA_PASSWORD}"`);
  }

  // ── 3. Seed Surahs ───────────────────────────────────────────
  console.log("\n📖 Checking Surahs...");
  const existingSurahCount = await prisma.surah.count();

  if (existingSurahCount === 0) {
    console.log("   Seeding 114 Surahs...");
    for (const surah of SURAH_DATA) {
      await prisma.surah.create({ data: surah });
    }
    console.log("   ✅ 114 Surahs seeded successfully");
  } else if (existingSurahCount < 114) {
    console.log(`   Found ${existingSurahCount}/114 Surahs, filling missing...`);
    for (const surah of SURAH_DATA) {
      await prisma.surah.upsert({
        where: { id: surah.id },
        update: surah,
        create: surah,
      });
    }
    console.log("   ✅ All 114 Surahs ensured");
  } else {
    console.log("   ✅ All 114 Surahs already exist — skipped");
  }

  // ── 4. Seed Parahs ───────────────────────────────────────────
  console.log("\n📗 Checking Parahs...");
  const existingParahCount = await prisma.parah.count();

  if (existingParahCount === 0) {
    console.log("   Seeding 30 Parahs...");
    for (const parah of PARAH_DATA) {
      await prisma.parah.create({ data: parah });
    }
    console.log("   ✅ 30 Parahs seeded successfully");
  } else if (existingParahCount < 30) {
    console.log(`   Found ${existingParahCount}/30 Parahs, filling missing...`);
    for (const parah of PARAH_DATA) {
      await prisma.parah.upsert({
        where: { id: parah.id },
        update: parah,
        create: parah,
      });
    }
    console.log("   ✅ All 30 Parahs ensured");
  } else {
    console.log("   ✅ All 30 Parahs already exist — skipped");
  }

  // ── Summary ──────────────────────────────────────────────────
  console.log("\n═══════════════════════════════════════");
  console.log("🎉 Seed complete!\n");
  console.log("   📋 Admin Credentials:");
  console.log("   ┌──────────────────────────────────────┐");
  console.log("   │  Username:  admin                    │");
  console.log("   │  Password:  admin123                 │");
  console.log("   │  Role:      ADMIN                    │");
  console.log("   └──────────────────────────────────────┘");
  console.log("");
  console.log("   📋 Test Nazim Credentials:");
  console.log("   ┌──────────────────────────────────────┐");
  console.log("   │  Nazim Username:  testnazim          │");
  console.log("   │  Nazim Password:  test1234           │");
  console.log("   │  Role:            NAZIM (Premium)    │");
  console.log("   ├──────────────────────────────────────┤");
  console.log("   │  Madrasa Username: testmadrasa       │");
  console.log("   │  Madrasa PIN:      1234              │");
  console.log("   └──────────────────────────────────────┘");
  console.log("");
  console.log("   📖 Quran Data:  114 Surahs + 30 Parahs");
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
