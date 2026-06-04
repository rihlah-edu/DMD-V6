# Task 4 — UI Enhancement Agent

## Task: Enhance global CSS, improve sidebar/app-shell design, add notification bell to header

## Work Completed

### 1. globals.css — 8 new CSS utility sections
- `.chart-container` — Gradient backgrounds for data visualization containers
- `@keyframes notificationPulse` + `.notification-dot` — Pulsing animation for unread indicators
- `.rich-tooltip` — Styled dark tooltip
- `.export-btn` — Export button with hover lift (light/dark modes)
- `.trend-bar` — Animated chart bars with hover brightness
- `.sidebar-active-item` — Vertical gradient bar indicator for active nav items
- `.empty-state-icon` — Gradient container for empty state illustrations

### 2. NotificationCenter component
- Bell icon button with unread count badge and pulse animation
- Popover with activity list fetched from `/api/activities`
- Color-coded icons per activity type
- RTL/Urdu support with proper alignment
- Loading and empty states

### 3. Activities API (`/api/activities`)
- Aggregates recent data from Student, Exam, Announcement, Class, User (USTAD), and Attendance models
- 7-day lookback, 5 items per type, sorted by recency, capped at 20

### 4. Export API (`/api/export`)
- CSV export for students, attendance (by class+date), diary (by class+date)
- Proper file download headers

### 5. App Shell updates
- NotificationCenter added to both mobile and desktop headers
- Sidebar user profile gradient background
- `sidebar-active-item` class on active nav buttons

### 6. i18n keys
- `notifications.title` and `notifications.noNotifications` in both Urdu and English

## Verification
- Lint: 0 errors, 1 pre-existing warning
- Dev server: 200 OK
