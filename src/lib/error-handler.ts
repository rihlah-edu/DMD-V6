import { toast } from "@/hooks/use-toast";

// ─── Error types ─────────────────────────────────────────────
export type AppError = {
  message: string;
  code?: string;
  status?: number;
  retryable?: boolean;
};

// ─── Parse error into structured AppError ─────────────────────
export function parseError(error: unknown): AppError {
  if (!error) {
    return { message: "نامعلوم خرابی", code: "UNKNOWN", retryable: false };
  }

  if (typeof error === "string") {
    return { message: error, code: "STRING_ERROR", retryable: false };
  }

  if (error instanceof Error) {
    const msg = error.message;

    // Network errors
    if (
      msg.includes("Failed to fetch") ||
      msg.includes("NetworkError") ||
      msg.includes("net::")
    ) {
      return {
        message: "نیٹ ورک کنکشن کا مسئلہ",
        code: "NETWORK",
        retryable: true,
      };
    }

    // Timeout
    if (
      msg.includes("timeout") ||
      msg.includes("Timeout") ||
      msg.includes("ABORTED")
    ) {
      return {
        message: "درخواست کا وقت ختم ہو گیا",
        code: "TIMEOUT",
        retryable: true,
      };
    }

    return { message: msg, code: "RUNTIME", retryable: false };
  }

  // Response-like errors
  const any = error as Record<string, unknown>;
  if (any?.status) {
    switch (any.status) {
      case 401:
        return {
          message: "سیشن ختم ہو گیا، دوبارہ لاگ ان کریں",
          code: "UNAUTHORIZED",
          status: 401,
          retryable: false,
        };
      case 403:
        return {
          message: "رسائی کی اجازت نہیں",
          code: "FORBIDDEN",
          status: 403,
          retryable: false,
        };
      case 404:
        return {
          message: "مطلوبہ معلومات نہیں ملی",
          code: "NOT_FOUND",
          status: 404,
          retryable: false,
        };
      case 429:
        return {
          message: "بہت زیادہ درخواستیں، تھوڑی دیر بعد کوشش کریں",
          code: "RATE_LIMIT",
          status: 429,
          retryable: true,
        };
      case 500:
        return {
          message: "سرور کا مسئلہ، بعد میں کوشش کریں",
          code: "SERVER",
          status: 500,
          retryable: true,
        };
      default:
        return {
          message: (any.message as string) || "درخواست ناکام",
          code: "HTTP",
          status: any.status as number,
          retryable: (any.status as number) >= 500,
        };
    }
  }

  return { message: "نامعلوم خرابی", code: "UNKNOWN", retryable: false };
}

// ─── Handle API error with toast ──────────────────────────────
export function handleApiError(error: unknown, customMessage?: string) {
  const appError = parseError(error);
  const message = customMessage || appError.message;

  toast({
    title: message,
    variant: "destructive",
  });

  // Auto-recover: redirect to login on 401
  if (appError.code === "UNAUTHORIZED") {
    setTimeout(() => {
      window.location.href = "/api/auth/signin";
    }, 2000);
  }

  return appError;
}

// ─── Retry wrapper ────────────────────────────────────────────
export async function withRetry<T>(
  fn: () => Promise<T>,
  options: {
    maxRetries?: number;
    delayMs?: number;
    onRetry?: (attempt: number, error: AppError) => void;
  } = {}
): Promise<T> {
  const { maxRetries = 2, delayMs = 1000, onRetry } = options;
  let lastError: AppError | null = null;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = parseError(error);

      if (!lastError.retryable || attempt === maxRetries) {
        throw error;
      }

      onRetry?.(attempt + 1, lastError);

      // Exponential backoff
      await new Promise((resolve) =>
        setTimeout(resolve, delayMs * Math.pow(2, attempt))
      );
    }
  }

  throw lastError;
}

// ─── Safe fetch with auto-retry ───────────────────────────────
export async function safeFetch<T>(
  url: string,
  options?: RequestInit,
  retryOptions?: { maxRetries?: number; delayMs?: number }
): Promise<{ data: T | null; error: AppError | null }> {
  try {
    const response = await withRetry(
      async () => {
        const res = await fetch(url, options);
        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          throw { status: res.status, message: body.error || res.statusText };
        }
        return res;
      },
      {
        maxRetries: retryOptions?.maxRetries ?? 1,
        delayMs: retryOptions?.delayMs ?? 500,
      }
    );

    const data = await response.json();
    return { data, error: null };
  } catch (error) {
    const appError = parseError(error);
    return { data: null, error: appError };
  }
}
