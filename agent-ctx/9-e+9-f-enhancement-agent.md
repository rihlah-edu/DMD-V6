# Task 9-e+9-f: Enhance Announcements Page + Fix Admin Settings

## Agent: Enhancement Agent

## Summary
Completed all requested enhancements to the Announcements component and Admin Settings component.

## Changes Made

### 1. Announcements Component (`/src/components/announcements.tsx`)
- **Quick Stats Row**: Added 3 stat cards (Total/Megaphone/emerald, Active/Bell/teal, Expired/BellOff/gray) computed from announcements array
- **Search/Filter Bar**: Added search input with `search-input` CSS class for client-side filtering by title/content, combined with role filter buttons
- **Enhanced Card Styling**: Added colored top border (emerald gradient for active, gray for expired) + subtle accent bar (2px width) positioned based on RTL direction
- **Gradient Header**: Replaced plain `bg-amber-100` icon box with `bg-gradient-to-br from-amber-100/80 to-amber-50/40 dark:from-amber-900/30 dark:to-amber-800/10`

### 2. Admin Settings Component (`/src/components/admin-settings.tsx`)
- **Dialog-based Password Change**: Converted inline form to Dialog UX with button trigger, DialogTitle/DialogDescription for accessibility
- **Password Strength Indicator**: 3-segment visual indicator (red/amber/emerald) with i18n labels (Weak/Medium/Strong)
- **Inline Validation**: Red border + mismatch message when confirm doesn't match new password
- **getPasswordStrength helper**: weak (<6 chars), medium (6+ chars with letters+numbers), strong (8+ chars with mixed case + numbers or letters+numbers+special)

### 3. i18n Keys Added (both en.ts and ur.ts)
- `announcements.totalAnnouncements`, `announcements.activeAnnouncements`, `announcements.expiredAnnouncements`, `announcements.searchPlaceholder`
- `adminSettings.changePassword`, `adminSettings.currentPassword`, `adminSettings.newPassword`, `adminSettings.confirmNewPassword`, `adminSettings.passwordWeak`, `adminSettings.passwordMedium`, `adminSettings.passwordStrong`, `adminSettings.passwordMismatch`

## Files Modified
1. `/src/components/announcements.tsx` - Stats, search, accent bars, gradient header
2. `/src/components/admin-settings.tsx` - Dialog UX, password strength, validation
3. `/src/lib/i18n/en.ts` - 12 new keys
4. `/src/lib/i18n/ur.ts` - 12 new keys

## Lint Results
- 0 errors in modified files
- Pre-existing errors in holidays.tsx unchanged
- Dev server compiling successfully
