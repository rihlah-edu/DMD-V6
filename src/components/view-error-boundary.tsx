"use client";

import { ReactNode } from "react";
import { ErrorBoundary } from "@/components/error-boundary";
import { useTranslation } from "@/lib/i18n";

interface ViewErrorBoundaryProps {
  children: ReactNode;
  /** Unique key to re-mount boundary when view changes */
  viewKey?: string;
}

/**
 * An i18n-aware error boundary wrapper for individual views.
 * Uses the useTranslation hook to pass localized strings to ErrorBoundary.
 * Wrap each view in page.tsx with this component so a crash in one view
 * doesn't take down the entire app.
 */
export default function ViewErrorBoundary({
  children,
  viewKey,
}: ViewErrorBoundaryProps) {
  const { t } = useTranslation();

  const labels = {
    title: t("errorBoundary.title"),
    description: t("errorBoundary.description"),
    retry: t("errorBoundary.retry"),
    goHome: t("errorBoundary.goHome"),
  };

  return (
    <ErrorBoundary key={viewKey} labels={labels}>
      {children}
    </ErrorBoundary>
  );
}
