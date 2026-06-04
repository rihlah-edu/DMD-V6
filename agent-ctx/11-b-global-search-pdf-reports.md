# Task 11-b: Global Search + PDF Reports Agent

## Task Summary
Created a global search component (Ctrl+K) and PDF report generation functionality for the Digital Maktab Diary app.

## Files Created
1. `/src/app/api/search/route.ts` — Search API endpoint that searches across Students, Teachers, Classes, Exams, and Announcements
2. `/src/components/global-search.tsx` — Global search component (command palette style) that opens via Ctrl+K or header search button
3. `/src/app/api/reports/pdf/route.ts` — PDF report API that generates printable HTML pages for attendance and results reports

## Files Modified
1. `/src/lib/i18n/en.ts` — Added `search.*` and `reportsPdf.*` i18n keys
2. `/src/lib/i18n/ur.ts` — Added `search.*` and `reportsPdf.*` i18n keys (Urdu translations)
3. `/src/components/keyboard-shortcuts-modal.tsx` — Changed Ctrl+K handler from opening help modal to dispatching `open-global-search` custom event
4. `/src/components/app-shell.tsx` — Added Search icon button in desktop header bar before NotificationCenter; imported GlobalSearch component
5. `/src/components/reports.tsx` — Added "Print Report" button in both individual and class report action button sections

## Key Implementation Details

### Global Search (Task 1)
- **Trigger**: Ctrl+K keyboard shortcut AND desktop header search button
- **Custom Event**: Uses `window.dispatchEvent(new CustomEvent('open-global-search'))` to communicate between keyboard-shortcuts-modal and global-search
- **Debounced Search**: 300ms delay before API call
- **Search API**: GET `/api/search?madrasaId=xxx&q=xxx` searches across 5 entity types with limit of 5 per type
- **UI**: Dialog-based command palette with magnifying glass icon, grouped results, type badges, keyboard navigation (arrow keys + Enter)
- **RTL Support**: Full Urdu/RTL support with `useTranslation` for `isUrdu` and `dir`
- **Result Navigation**: Clicking a result calls `setActiveView()` to navigate; students also set `setSelectedStudentId()`

### PDF Reports (Task 2)
- **Attendance Report**: Shows class name, date range, student list with attendance counts and percentages
- **Results Report**: Shows exam name, student list with marks and grades
- **HTML-based**: Returns printable HTML with auto-print dialog, Urdu RTL support, Noto Naskh Arabic font
- **Print-friendly**: No backgrounds, black text, proper margins, signature areas
- **API**: GET `/api/reports/pdf?madrasaId=xxx&type=attendance|results&classId=xxx&from=xxx&to=xxx`
- **UI Integration**: "Print Report" button added in both individual and class report sections, opens in new tab

### i18n Keys Added
- `search.title`: "Search" / "تلاش"
- `search.placeholder`: "Search students, teachers, classes..." / "طلباء، اساتذہ، کلاسیں تلاش کریں..."
- `search.noResults`: "No results found" / "کوئی نتیجہ نہیں ملا"
- `search.students`: "Students" / "طلباء"
- `search.teachers`: "Teachers" / "اساتذہ"
- `search.classes`: "Classes" / "کلاسیں"
- `search.exams`: "Exams" / "امتحانات"
- `search.announcements`: "Announcements" / "اعلانات"
- `search.quickJump`: "Quick Jump" / "فوری جست"
- `reportsPdf.printReport`: "Print Report" / "رپورٹ پرنٹ"
- `reportsPdf.attendanceReport`: "Attendance Report" / "حاضری رپورٹ"
- `reportsPdf.resultsReport`: "Results Report" / "نتائج رپورٹ"
- `reportsPdf.generatedOn`: "Generated on" / "تخلیق کی گئی"

## Lint Status
- 0 errors, 1 pre-existing warning (custom font in layout.tsx)
- Dev server running stable with 200 OK responses
