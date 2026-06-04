# Task 3 — Fee Management Agent

## Summary
Implemented complete Fee Management feature across the full stack for the Digital Maktab Diary project.

## Files Modified
1. `src/lib/store.ts` — Added "fees" to ActiveView type
2. `src/app/api/settings/route.ts` — Added baseFee to PUT handler
3. `src/components/settings.tsx` — Added Fee Settings section with baseFee input
4. `src/app/api/students/route.ts` — Added feeDiscount to POST handler
5. `src/app/api/students/[id]/route.ts` — Added feeDiscount to PUT handler
6. `src/components/students.tsx` — Added feeDiscount to form data, UI, and handlers
7. `src/components/app-shell.tsx` — Added fees nav item and view label key
8. `src/app/page.tsx` — Added fees case and FeeManagement import
9. `src/lib/i18n/en.ts` — Added nav.fees, viewLabels.fees, and full fees section
10. `src/lib/i18n/ur.ts` — Added nav.fees, viewLabels.fees, and full fees section

## Files Created
1. `src/app/api/fees/route.ts` — GET (list), POST (bulk generate)
2. `src/app/api/fees/pay/route.ts` — POST (record payment)
3. `src/app/api/fees/[id]/route.ts` — GET, PUT, DELETE
4. `src/app/api/fees/stats/route.ts` — GET (statistics)
5. `src/components/fee-management.tsx` — Main Fee Management UI component

## Key Implementation Details
- Base fee stored on Madrasa model, discount on Student model
- Fee generation creates FeeRecord per student per month with auto-calculated payableAmount
- Payment recording creates FeePayment and updates FeeRecord status (UNPAID → PARTIAL → PAID)
- Unique constraint prevents duplicate fee records per student per month
- 5 payment methods supported: CASH, BANK, JAZZCASH, EASYPAISA, OTHER
- Full RTL Urdu support with 50+ i18n keys per language
- Lint: 0 errors, 1 pre-existing warning
