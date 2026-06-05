"use client";

import { Component, ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { AlertTriangle, RefreshCw, LayoutDashboard } from "lucide-react";

interface ErrorBoundaryLabels {
  title: string;
  description: string;
  retry: string;
  goHome: string;
}

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
  labels?: ErrorBoundaryLabels;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error("[ErrorBoundary]", error, errorInfo);
  }

  handleRetry = () => {
    this.setState({ hasError: false, error: null });
  };

  handleGoHome = () => {
    window.location.href = "/";
  };

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) return this.props.fallback;

      const isDev = process.env.NODE_ENV === "development";
      const labels = this.props.labels || {
        title: "Something Went Wrong",
        description: "An unexpected error occurred. Please try again.",
        retry: "Try Again",
        goHome: "Dashboard",
      };

      return (
        <div className="flex items-center justify-center min-h-[400px] p-6 relative overflow-hidden">
          {/* Animated gradient background */}
          <div
            className="absolute inset-0 animate-gradient-shift"
            style={{
              background:
                "linear-gradient(135deg, oklch(0.97 0.01 0) 0%, oklch(0.95 0.02 25) 25%, oklch(0.97 0.01 280) 50%, oklch(0.95 0.02 350) 75%, oklch(0.97 0.01 0) 100%)",
              backgroundSize: "400% 400%",
            }}
          />
          <div
            className="absolute inset-0 dark:opacity-100 opacity-0"
            style={{
              background:
                "linear-gradient(135deg, oklch(0.18 0.02 0) 0%, oklch(0.15 0.03 25) 25%, oklch(0.18 0.02 280) 50%, oklch(0.15 0.03 350) 75%, oklch(0.18 0.02 0) 100%)",
              backgroundSize: "400% 400%",
            }}
          />

          {/* Decorative dots pattern */}
          <div
            className="absolute inset-0 pointer-events-none opacity-[0.04] dark:opacity-[0.06]"
            style={{
              backgroundImage:
                "radial-gradient(circle, oklch(0.5 0.1 0) 1px, transparent 1px)",
              backgroundSize: "24px 24px",
            }}
          />

          {/* Decorative subtle grid */}
          <div
            className="absolute inset-0 pointer-events-none opacity-[0.03] dark:opacity-[0.05]"
            style={{
              backgroundImage: `
                linear-gradient(oklch(0.5 0.1 0 / 0.3) 1px, transparent 1px),
                linear-gradient(90deg, oklch(0.5 0.1 0 / 0.3) 1px, transparent 1px)
              `,
              backgroundSize: "60px 60px",
            }}
          />

          <div className="max-w-md w-full text-center space-y-6 relative z-10">
            {/* Icon with slow pulse */}
            <div className="relative mx-auto">
              {/* Outer glow ring */}
              <div
                className="absolute -inset-4 rounded-3xl opacity-20 animate-[slowPulse_3s_ease-in-out_infinite]"
                style={{
                  background:
                    "radial-gradient(circle, oklch(0.6 0.15 25 / 0.3), transparent 70%)",
                }}
              />
              <div className="relative mx-auto flex h-20 w-20 items-center justify-center rounded-2xl bg-gradient-to-br from-red-100 to-red-50 dark:from-red-900/30 dark:to-red-800/20 shadow-lg border border-red-200/50 dark:border-red-800/30">
                <AlertTriangle className="h-10 w-10 text-red-500 dark:text-red-400 animate-[slowPulse_3s_ease-in-out_infinite]" />
              </div>
            </div>

            {/* Text content */}
            <div className="space-y-2">
              <h2 className="text-xl font-bold text-foreground">
                {labels.title}
              </h2>
              <p className="text-sm text-muted-foreground leading-relaxed">
                {labels.description}
              </p>
            </div>

            {/* Error detail (dev only) */}
            {isDev && this.state.error && (
              <div className="p-3 rounded-xl bg-red-50/80 dark:bg-red-900/20 border border-red-200/60 dark:border-red-800/30 text-left backdrop-blur-sm">
                <p className="text-xs font-mono text-red-600 dark:text-red-400 break-all">
                  {this.state.error.message}
                </p>
              </div>
            )}

            {/* Action buttons */}
            <div className="flex items-center justify-center gap-3">
              <Button
                onClick={this.handleRetry}
                className="gap-2 bg-gradient-to-r from-emerald-600 to-emerald-500 hover:from-emerald-700 hover:to-emerald-600 text-white rounded-xl shadow-md shadow-emerald-500/20 hover:shadow-lg hover:shadow-emerald-500/30 transition-all duration-200"
              >
                <RefreshCw className="h-4 w-4" />
                {labels.retry}
              </Button>
              <Button
                variant="outline"
                onClick={this.handleGoHome}
                className="gap-2 rounded-xl border-muted-foreground/20 hover:bg-muted/50 transition-all duration-200"
              >
                <LayoutDashboard className="h-4 w-4" />
                {labels.goHome}
              </Button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
