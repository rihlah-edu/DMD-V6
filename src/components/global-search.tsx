"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useSession } from "next-auth/react";
import { useAppStore, type ActiveView } from "@/lib/store";
import { useTranslation } from "@/lib/i18n";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Search,
  GraduationCap,
  UserCheck,
  BookOpen,
  FileCheck,
  Megaphone,
  Loader2,
  Clock,
  Trash2,
} from "lucide-react";

const urdu = { fontFamily: "var(--urdu-font-family)" } as const;

// ─── Recent searches storage key ──────────────────────────────
const RECENT_SEARCHES_KEY = "dmd-recent-searches";
const MAX_RECENT = 5;

interface SearchResult {
  type: "student" | "teacher" | "class" | "exam" | "announcement";
  id: string;
  name: string;
  subtitle: string;
}

type ResultType = SearchResult["type"];

const TYPE_CONFIG: Record<
  ResultType,
  { icon: React.ReactNode; view: ActiveView; color: string }
> = {
  student: {
    icon: <GraduationCap className="h-4 w-4" />,
    view: "students",
    color: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400",
  },
  teacher: {
    icon: <UserCheck className="h-4 w-4" />,
    view: "teachers",
    color: "bg-teal-100 text-teal-700 dark:bg-teal-900/30 dark:text-teal-400",
  },
  class: {
    icon: <BookOpen className="h-4 w-4" />,
    view: "classes",
    color: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400",
  },
  exam: {
    icon: <FileCheck className="h-4 w-4" />,
    view: "exams",
    color: "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400",
  },
  announcement: {
    icon: <Megaphone className="h-4 w-4" />,
    view: "announcements",
    color: "bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-400",
  },
};

const TYPE_ORDER: ResultType[] = [
  "student",
  "teacher",
  "class",
  "exam",
  "announcement",
];

const TYPE_I18N_KEYS: Record<ResultType, string> = {
  student: "search.students",
  teacher: "search.teachers",
  class: "search.classes",
  exam: "search.exams",
  announcement: "search.announcements",
};

// ─── Recent searches helpers ──────────────────────────────────
function getRecentSearches(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const stored = localStorage.getItem(RECENT_SEARCHES_KEY);
    return stored ? JSON.parse(stored) : [];
  } catch {
    return [];
  }
}

function saveRecentSearch(query: string) {
  if (!query.trim()) return;
  try {
    const existing = getRecentSearches();
    // Remove duplicates and add to front
    const filtered = existing.filter(
      (s) => s.toLowerCase() !== query.trim().toLowerCase()
    );
    const updated = [query.trim(), ...filtered].slice(0, MAX_RECENT);
    localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(updated));
  } catch {
    // silent
  }
}

function clearRecentSearches() {
  try {
    localStorage.removeItem(RECENT_SEARCHES_KEY);
  } catch {
    // silent
  }
}

export default function GlobalSearch() {
  const { t, dir, isUrdu } = useTranslation();
  const { setActiveView, setSelectedStudentId } = useAppStore();
  const { data: session } = useSession();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(-1);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const madrasaId = (session?.user as any)?.madrasaId || "";

  // Load recent searches when dialog opens
  useEffect(() => {
    if (open) {
      setRecentSearches(getRecentSearches());
    }
  }, [open]);

  // Listen for custom event to open search
  useEffect(() => {
    const handleOpenSearch = () => {
      setOpen(true);
      setQuery("");
      setResults([]);
      setSelectedIndex(-1);
      setRecentSearches(getRecentSearches());
    };
    window.addEventListener("open-global-search", handleOpenSearch);
    return () =>
      window.removeEventListener("open-global-search", handleOpenSearch);
  }, []);

  // Listen for close dialog event
  useEffect(() => {
    const handleClose = () => setOpen(false);
    window.addEventListener("close-active-dialog", handleClose);
    return () => window.removeEventListener("close-active-dialog", handleClose);
  }, []);

  // Focus input when dialog opens
  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [open]);

  // Debounced search
  useEffect(() => {
    if (!query.trim() || query.trim().length < 2) {
      setResults([]);
      setLoading(false);
      return;
    }

    if (debounceRef.current) clearTimeout(debounceRef.current);

    setLoading(true);
    debounceRef.current = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/search?madrasaId=${madrasaId}&q=${encodeURIComponent(query.trim())}`
        );
        if (res.ok) {
          const data = await res.json();
          setResults(data.results || []);
        } else {
          setResults([]);
        }
      } catch {
        setResults([]);
      } finally {
        setLoading(false);
      }
      setSelectedIndex(-1);
    }, 300);

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [query, madrasaId]);

  // Handle result selection
  const handleSelect = useCallback(
    (result: SearchResult) => {
      const config = TYPE_CONFIG[result.type];
      setActiveView(config.view);
      if (result.type === "student") {
        setSelectedStudentId(result.id);
      }
      // Save to recent searches
      saveRecentSearch(result.name);
      setOpen(false);
      setQuery("");
      setResults([]);
    },
    [setActiveView, setSelectedStudentId]
  );

  // Handle recent search click
  const handleRecentSearch = useCallback(
    (searchQuery: string) => {
      setQuery(searchQuery);
    },
    []
  );

  // Clear recent searches
  const handleClearRecent = useCallback(() => {
    clearRecentSearches();
    setRecentSearches([]);
  }, []);

  // Keyboard navigation
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setSelectedIndex((prev) =>
          prev < results.length - 1 ? prev + 1 : prev
        );
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setSelectedIndex((prev) => (prev > 0 ? prev - 1 : prev));
      } else if (e.key === "Enter" && selectedIndex >= 0 && results[selectedIndex]) {
        e.preventDefault();
        handleSelect(results[selectedIndex]);
      } else if (e.key === "Escape") {
        setOpen(false);
      }
    },
    [results, selectedIndex, handleSelect]
  );

  // Group results by type
  const groupedResults = TYPE_ORDER.map((type) => ({
    type,
    label: t(TYPE_I18N_KEYS[type]),
    items: results.filter((r) => r.type === type),
  })).filter((g) => g.items.length > 0);

  // Detect platform for shortcut display
  const isMac =
    typeof navigator !== "undefined" &&
    /Mac|iPhone|iPad/.test(navigator.userAgent);
  const modKey = isMac ? "⌘" : "Ctrl";

  // Whether to show recent searches (no active query)
  const showRecent = query.trim().length < 2 && recentSearches.length > 0;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent
        dir={dir}
        className="max-w-[95vw] sm:max-w-lg p-0 gap-0 rounded-2xl overflow-hidden"
      >
        <DialogHeader className="sr-only">
          <DialogTitle>{t("search.title")}</DialogTitle>
          <DialogDescription>
            {t("search.placeholder")}
          </DialogDescription>
        </DialogHeader>

        {/* Search Input */}
        <div className="flex items-center gap-3 px-4 py-3 border-b border-border/50">
          <Search className="h-5 w-5 text-muted-foreground shrink-0" />
          <Input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={t("search.placeholder")}
            className="border-0 shadow-none focus-visible:ring-0 text-base px-0"
            style={isUrdu ? urdu : undefined}
          />
          {loading && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground shrink-0" />}
          <kbd className="hidden sm:inline-flex h-6 items-center rounded-md border border-border bg-muted/50 px-1.5 text-[10px] font-mono text-muted-foreground shrink-0">
            ESC
          </kbd>
        </div>

        {/* Results / Recent */}
        <ScrollArea className="max-h-80">
          {/* No results state */}
          {query.trim().length >= 2 && !loading && results.length === 0 && (
            <div className="flex flex-col items-center justify-center py-10 px-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted/50 mb-3">
                <Search className="h-5 w-5 text-muted-foreground/80" />
              </div>
              <p
                className="text-sm text-muted-foreground/70"
                style={isUrdu ? urdu : undefined}
              >
                {t("search.noResults")}
              </p>
            </div>
          )}

          {/* Grouped search results */}
          {groupedResults.map((group) => (
            <div key={group.type}>
              <div className="px-4 py-2">
                <span
                  className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground/80"
                  style={isUrdu ? urdu : undefined}
                >
                  {group.label}
                </span>
              </div>
              {group.items.map((item, idx) => {
                const globalIndex = results.indexOf(item);
                const isSelected = globalIndex === selectedIndex;
                const config = TYPE_CONFIG[item.type];

                return (
                  <button
                    key={`${item.type}-${item.id}`}
                    className={`flex items-center gap-3 w-full px-4 py-2.5 transition-colors ${
                      isSelected
                        ? "bg-emerald-50 dark:bg-emerald-900/15"
                        : "hover:bg-muted/40"
                    } ${isUrdu ? "text-right" : "text-left"}`}
                    onClick={() => handleSelect(item)}
                    onMouseEnter={() => setSelectedIndex(globalIndex)}
                    type="button"
                  >
                    <div
                      className={`flex h-8 w-8 items-center justify-center rounded-lg shrink-0 ${config.color}`}
                    >
                      {config.icon}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p
                        className="text-sm font-medium text-foreground truncate"
                        style={isUrdu ? urdu : undefined}
                      >
                        {item.name}
                      </p>
                      {item.subtitle && (
                        <p className="text-xs text-muted-foreground/80 truncate">
                          {item.subtitle}
                        </p>
                      )}
                    </div>
                    <Badge
                      variant="secondary"
                      className="text-[9px] px-1.5 py-0 rounded-md shrink-0 bg-muted/50 text-muted-foreground/80"
                      style={isUrdu ? urdu : undefined}
                    >
                      {t(TYPE_I18N_KEYS[item.type])}
                    </Badge>
                  </button>
                );
              })}
            </div>
          ))}

          {/* Recent searches */}
          {showRecent && (
            <div>
              <div className="flex items-center justify-between px-4 py-2">
                <span
                  className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground/80"
                  style={isUrdu ? urdu : undefined}
                >
                  {t("search.recent")}
                </span>
                <button
                  onClick={handleClearRecent}
                  className="flex items-center gap-1 text-[10px] text-muted-foreground/80 hover:text-destructive transition-colors"
                  type="button"
                >
                  <Trash2 className="h-3 w-3" />
                  <span style={isUrdu ? urdu : undefined}>
                    {isUrdu ? "صاف" : "Clear"}
                  </span>
                </button>
              </div>
              {recentSearches.map((searchQuery, idx) => (
                <button
                  key={`recent-${idx}`}
                  className="flex items-center gap-3 w-full px-4 py-2 hover:bg-muted/40 transition-colors"
                  onClick={() => handleRecentSearch(searchQuery)}
                  type="button"
                >
                  <Clock className="h-4 w-4 text-muted-foreground/70 shrink-0" />
                  <span
                    className="text-sm text-foreground/70 truncate flex-1"
                    style={isUrdu ? urdu : undefined}
                  >
                    {searchQuery}
                  </span>
                </button>
              ))}
            </div>
          )}

          {/* Quick Jump hint when no query and no recent */}
          {query.trim().length < 2 && recentSearches.length === 0 && (
            <div className="flex flex-col items-center justify-center py-8 px-4">
              <p
                className="text-xs text-muted-foreground/80"
                style={isUrdu ? urdu : undefined}
              >
                {t("search.quickJump")}
              </p>
              <div className="flex items-center gap-2 mt-3">
                <kbd className="inline-flex h-6 items-center rounded-md border border-border bg-muted/50 px-2 text-[10px] font-mono text-muted-foreground">
                  {modKey}+K
                </kbd>
              </div>
            </div>
          )}
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
}
