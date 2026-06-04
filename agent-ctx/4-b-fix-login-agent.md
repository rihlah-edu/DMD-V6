# Task 4-b: Fix Login Issues and Add New Features

## Agent: Fix & Enhancement Agent

## Summary of Changes

### 1. Fixed Error Message Language Inconsistency on Login
- API routes `/api/auth/verify-institution` and `/api/auth/register` were returning hardcoded Urdu error strings
- Replaced all Urdu error strings with English error codes (e.g., "INSTITUTION_NOT_FOUND", "WRONG_PASSWORD")
- Added `translateApiError()` helper in login-page.tsx that maps error codes to i18n `t()` calls
- Added 11 new i18n keys to both en.ts and ur.ts

### 2. Fixed Registration Form Silent Failure
- Made Tabs component controlled with `regTab`/`setRegTab` state
- Added auto-switch to login tab 3 seconds after successful registration
- Auto-reset all registration form fields after success
- Error messages now properly translated via `translateApiError()`

### 3. Fixed DialogTitle Accessibility
- Student Profile Dialog already had sr-only DialogTitle (added by previous agent)
- Replaced hardcoded Urdu sr-only text with i18n `t()` calls
- All other Dialog components already have proper DialogTitle elements

## Files Modified
- `src/app/api/auth/verify-institution/route.ts` - Error codes replacing Urdu
- `src/app/api/auth/register/route.ts` - Error codes replacing Urdu
- `src/components/login-page.tsx` - translateApiError helper, controlled Tabs, auto-switch
- `src/lib/i18n/en.ts` - 11 new i18n keys
- `src/lib/i18n/ur.ts` - 11 new i18n keys
- `src/components/students.tsx` - Replaced hardcoded Urdu in sr-only DialogTitle

## Verification
- ESLint: 0 errors, 1 pre-existing warning
- Dev server: running stable, compiling successfully
- API endpoints tested: returning proper error codes
