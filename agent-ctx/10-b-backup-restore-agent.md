# Task 10-b: Backup/Restore Feature Agent

## Task: Add Data Backup/Restore feature with API and UI integration

### Work Log:
- Read worklog.md to understand all previous work (Tasks 1-9 completed)
- Read prisma/schema.prisma to understand data models (20 models including Backup)
- Read existing /src/app/api/backup/route.ts — already had GET (export) and POST (restore/merge) endpoints fully implemented
- Read existing /src/app/api/backups/route.ts — already had GET (list), POST (create), PUT (restore/replace) endpoints
- Verified i18n keys already exist in both en.ts and ur.ts under backup.* namespace (27 keys each)
- Read /src/components/settings.tsx — already imported BackupRestoreUI and rendered it in the backup section
- Created /src/components/backup-restore.tsx — the BackupRestoreUI component:
  - "use client" component accepting madrasaId, madrasaName, role props
  - Two tabs: Export / Import using shadcn/ui Tabs component
  - Export Tab: Checkable list of 10 data types with color-coded icons; Create Backup button with 3 download methods; Last backup date from localStorage
  - Import Tab: Drag-and-drop file upload; .json validation; backup preview card with version, date, madrasaName, record counts; Restore button with AlertDialog confirmation; Success summary with per-type count badges
  - RTL-aware with useTranslation hook for isUrdu and dir
  - Responsive grid layout (2 cols mobile, 3 cols desktop)
  - Emerald/teal color scheme matching app theme
  - Permission guard: only NAZIM/ADMIN can create/restore backups
- Fixed Label import (replaced inline helper with @/components/ui/label import)
- Fixed export toast message (changed from restoreSuccess to backupCreated)
- Verified API route handles all required data types with merge/upsert pattern
- Ran ESLint: 0 errors, 1 pre-existing warning (custom font in layout.tsx)
- Dev server running stable

### Stage Summary:
- **Created**: BackupRestoreUI component at /src/components/backup-restore.tsx (717 lines)
- **Verified existing**: API routes (/api/backup, /api/backups), i18n keys (27 keys in both en.ts and ur.ts), Settings integration
- Component features: Export tab with checkable data types + download, Import tab with drag-drop + preview + restore with confirmation dialog
- All i18n keys for backup namespace already present in both language files
- App compiles without errors (lint: 0 errors, 1 pre-existing warning)
