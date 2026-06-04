import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";

// GET /api/students/[id]/progress — Student Hifz progress tracker
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id: studentId } = await params;

    // Verify student exists
    const student = await db.student.findUnique({
      where: { id: studentId },
      select: { id: true, name: true, currentClassId: true, madrasaId: true },
    });

    if (!student) {
      return NextResponse.json({ error: "Student not found" }, { status: 404 });
    }

    // Fetch all diary entries for this student (ordered by date DESC)
    const diaryEntries = await db.diary.findMany({
      where: { studentId },
      orderBy: { date: "desc" },
      select: {
        id: true,
        date: true,
        sabaqSurahId: true,
        sabaqAyatFrom: true,
        sabaqAyatTo: true,
        sabaqQuality: true,
        manzilEntries: {
          select: {
            parahId: true,
            isHalf: true,
            errors: true,
            quality: true,
          },
        },
      },
    });

    // Fetch Quran reference data
    const [surahs, parahs] = await Promise.all([
      db.surah.findMany({ orderBy: { id: "asc" } }),
      db.parah.findMany({
        orderBy: { id: "asc" },
        include: {
          startSurah: { select: { id: true, nameUrdu: true, totalAyat: true } },
          endSurah: { select: { id: true, nameUrdu: true, totalAyat: true } },
        },
      }),
    ]);

    // ── Calculate para-level progress ──
    // A para is "completed" if the student has manzil entry with AALA/BEHTAR quality
    // A para is "inProgress" if there's any manzil entry but quality is KAMZOR or null
    // A para is "notStarted" if there's no manzil entry for it
    const paraStatusMap = new Map<number, { status: "completed" | "inProgress" | "notStarted"; quality: string | null }>();

    for (const entry of diaryEntries) {
      for (const m of entry.manzilEntries) {
        const pid = m.parahId;
        if (pid < 1 || pid > 30) continue;
        const existing = paraStatusMap.get(pid);
        if (m.quality === "AALA" || m.quality === "BEHTAR") {
          paraStatusMap.set(pid, { status: "completed", quality: m.quality });
        } else if (m.quality === "KAMZOR") {
          if (existing?.status !== "completed") {
            paraStatusMap.set(pid, { status: "inProgress", quality: m.quality });
          }
        } else {
          if (!existing || existing.status === "notStarted") {
            paraStatusMap.set(pid, { status: "inProgress", quality: m.quality });
          }
        }
      }
    }

    const paraProgress = Array.from({ length: 30 }, (_, i) => {
      const pid = i + 1;
      const info = paraStatusMap.get(pid);
      return {
        id: pid,
        name: parahs.find((p) => p.id === pid)?.name || `پارہ ${pid}`,
        status: info?.status || "notStarted",
        quality: info?.quality || null,
      };
    });

    // ── Find current sabaq position ──
    // Look for the latest diary entry with sabaqSurahId
    const latestSabaqEntry = diaryEntries.find(
      (e) => e.sabaqSurahId != null && e.sabaqAyatFrom != null && e.sabaqAyatTo != null
    );

    let currentSabaq = null;
    if (latestSabaqEntry) {
      const surah = surahs.find((s) => s.id === latestSabaqEntry.sabaqSurahId);
      // Find which para this sabaq belongs to
      const sabaqPara = parahs.find(
        (p) =>
          (latestSabaqEntry.sabaqSurahId! > p.startSurahId &&
            latestSabaqEntry.sabaqSurahId! < p.endSurahId) ||
          (latestSabaqEntry.sabaqSurahId === p.startSurahId &&
            latestSabaqEntry.sabaqAyatFrom! >= p.startAyat) ||
          (latestSabaqEntry.sabaqSurahId === p.endSurahId &&
            latestSabaqEntry.sabaqAyatTo! <= p.endAyat)
      );

      if (surah && sabaqPara) {
        // Calculate progress within current para
        const totalAyatInPara =
          sabaqPara.endSurahId === sabaqPara.startSurahId
            ? sabaqPara.endAyat - sabaqPara.startAyat + 1
            : // Multi-surah para: sum up all ayat
              surahs
                .filter((s) => s.id >= sabaqPara.startSurahId && s.id <= sabaqPara.endSurahId)
                .reduce((sum, s) => {
                  if (s.id === sabaqPara.startSurahId && s.id === sabaqPara.endSurahId) {
                    return sum + (sabaqPara.endAyat - sabaqPara.startAyat + 1);
                  } else if (s.id === sabaqPara.startSurahId) {
                    return sum + (s.totalAyat - sabaqPara.startAyat + 1);
                  } else if (s.id === sabaqPara.endSurahId) {
                    return sum + sabaqPara.endAyat;
                  }
                  return sum + s.totalAyat;
                }, 0);

        // How far into this para the student has reached
        // Calculate from the start of the para to the current sabaq position
        let ayatReachedInPara = 0;
        for (const s of surahs.filter(
          (s) => s.id >= sabaqPara.startSurahId && s.id <= sabaqPara.endSurahId
        )) {
          if (s.id < latestSabaqEntry.sabaqSurahId!) {
            // Full surah counted
            if (s.id === sabaqPara.startSurahId) {
              ayatReachedInPara += s.totalAyat - sabaqPara.startAyat + 1;
            } else {
              ayatReachedInPara += s.totalAyat;
            }
          } else if (s.id === latestSabaqEntry.sabaqSurahId) {
            if (s.id === sabaqPara.startSurahId) {
              ayatReachedInPara +=
                latestSabaqEntry.sabaqAyatTo! - sabaqPara.startAyat + 1;
            } else {
              ayatReachedInPara += latestSabaqEntry.sabaqAyatTo!;
            }
          }
        }

        const paraProgressPercent =
          totalAyatInPara > 0
            ? Math.min(Math.round((ayatReachedInPara / totalAyatInPara) * 100), 100)
            : 0;

        currentSabaq = {
          surahId: latestSabaqEntry.sabaqSurahId,
          surahNameUrdu: surah.nameUrdu,
          surahNameArabic: surah.nameArabic,
          ayatFrom: latestSabaqEntry.sabaqAyatFrom,
          ayatTo: latestSabaqEntry.sabaqAyatTo,
          totalAyatInSurah: surah.totalAyat,
          paraId: sabaqPara.id,
          paraName: sabaqPara.name,
          paraProgress: paraProgressPercent,
          ayatReachedInPara,
          totalAyatInPara,
        };
      }
    }

    // ── Overall Quran progress ──
    const completedParas = paraProgress.filter((p) => p.status === "completed").length;
    const inProgressParas = paraProgress.filter((p) => p.status === "inProgress").length;
    const overallPercent = Math.round((completedParas / 30) * 100);

    return NextResponse.json({
      studentId: student.id,
      studentName: student.name,
      currentSabaq,
      paraProgress,
      completedParas,
      inProgressParas,
      overallPercent,
    });
  } catch (error) {
    console.error("Student progress GET error:", error);
    return NextResponse.json({ error: "Progress data load failed" }, { status: 500 });
  }
}
