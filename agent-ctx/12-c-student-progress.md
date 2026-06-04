# Task 12-c: Student Progress Tracker Component

## Summary
Created a visual Student Progress Tracker component and integrated it into the Student Profile Dialog.

## Files Created
1. `/home/z/my-project/src/components/student-progress.tsx` — New StudentProgress component

## Files Modified
1. `/home/z/my-project/src/components/students.tsx` — Added import + rendered `<StudentProgress>` between Teachers section and Class History Timeline in the Student Profile Dialog
2. `/home/z/my-project/src/lib/i18n/en.ts` — Added 8 new i18n keys under `students` section
3. `/home/z/my-project/src/lib/i18n/ur.ts` — Added 8 new i18n keys under `students` section

## i18n Keys Added
- `students.progress`: "Progress" / "پیش رفت"
- `students.manzilProgress`: "Manzil Progress" / "منزل کی پیش رفت"
- `students.weeklySabaq`: "Weekly Sabaq" / "ہفتہ وار سبق"
- `students.qualityTrend`: "Quality Trend" / "کیفیت کا رجحان"
- `students.attendanceStreak`: "Attendance Streak" / "حاضری کا سلسلہ"
- `students.days`: "days" / "دن"
- `students.parah`: "Parah" / "پارہ"
- `students.noProgressData`: "No progress data available" / "پیش رفت کا کوئی ڈیٹا نہیں"

## Component Features
1. **Manzil Progress Bar**: 30 small squares (1-30) in a flex-wrap row; emerald=completed, amber=in-progress, muted=not-started; with count "X/30" and legend
2. **Weekly Sabaq Trend**: Mini bar chart showing daily ayah count for last 7 days with locale-aware day names
3. **Quality Trend**: Small colored dots (emerald=AALA, amber=BEHTER, red=KAMZOR) for last 7 diary entries, with legend
4. **Attendance Streak**: Consecutive present days with fire icon, color-coded by streak length (7+=orange, 3+=amber, else muted)
5. Loading state with Skeleton
6. Empty/error state with graceful fallback message
7. Full RTL/Urdu support with `isUrdu` checks
8. Fetches data from existing `/api/diary` and `/api/attendance` endpoints using `cachedFetch`

## Lint Result
0 errors, 1 pre-existing warning (custom font in layout.tsx)

## Dev Server
Running stable, compilation successful
