"use client";

import { Component, ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { AlertTriangle, RefreshCw, LayoutDashboard } from "lucide-react";

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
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

      return (
        <div className="flex items-center justify-center min-h-[400px] p-6">
          <div className="max-w-md w-full text-center space-y-6">
            <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-2xl bg-gradient-to-br from-red-100 to-red-50 dark:from-red-900/30 dark:to-red-800/20 shadow-lg">
              <AlertTriangle className="h-10 w-10 text-red-500 dark:text-red-400" />
            </div>
            <div className="space-y-2">
              <h2 className="text-xl font-bold text-foreground">
                کچھ غلط ہو گیا
              </h2>
              <p className="text-sm text-muted-foreground">
                ایک غیر متوقع خرابی آ گئی ہے۔ براہ کرم دوبارہ کوشش کریں۔
              </p>
            </div>
            {isDev && this.state.error && (
              <div className="p-3 rounded-xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-left">
                <p className="text-xs font-mono text-red-600 dark:text-red-400 break-all">
                  {this.state.error.message}
                </p>
              </div>
            )}
            <div className="flex items-center justify-center gap-3">
              <Button
                onClick={this.handleRetry}
                className="gap-2 bg-gradient-to-l from-emerald-600 to-emerald-500 hover:from-emerald-700 hover:to-emerald-600 text-white rounded-xl"
              >
                <RefreshCw className="h-4 w-4" />
                دوبارہ کوشش
              </Button>
              <Button
                variant="outline"
                onClick={this.handleGoHome}
                className="gap-2 rounded-xl"
              >
                <LayoutDashboard className="h-4 w-4" />
                ڈیش بورڈ
              </Button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
