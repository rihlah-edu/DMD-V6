"use client";

import { useState, useEffect, useCallback } from "react";
import { useAppStore, type ActiveView } from "@/lib/store";
import { useTranslation } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  Keyboard,
  LayoutDashboard,
  GraduationCap,
  Search,
  HelpCircle,
  UserPlus,
  Download,
  Printer,
  X,
} from "lucide-react";
import { toast } from "@/hooks/use-toast";

// ─── Urdu font style helper ──────────────────────────────────
const urdu = { fontFamily: "var(--urdu-font-family)" } as const;

// ─── Shortcut definition ─────────────────────────────────────
interface ShortcutDef {
  keys: string[];
  labelKey: string;
  icon: React.ReactNode;
  action?: ActiveView;
  customAction?: string; // "newStudent" | "export" | "print" | "search" | "help"
}

const SHORTCUTS: ShortcutDef[] = [
  {
    keys: ["Ctrl", "K"],
    labelKey: "shortcuts.search",
    icon: <Search className="h-4 w-4" />,
    customAction: "search",
  },
  {
    keys: ["Ctrl", "N"],
    labelKey: "shortcuts.newStudent",
    icon: <UserPlus className="h-4 w-4" />,
    customAction: "newStudent",
  },
  {
    keys: ["Ctrl", "D"],
    labelKey: "shortcuts.dashboard",
    icon: <LayoutDashboard className="h-4 w-4" />,
    action: "dashboard",
  },
  {
    keys: ["Ctrl", "S"],
    labelKey: "shortcuts.students",
    icon: <GraduationCap className="h-4 w-4" />,
    action: "students",
  },
  {
    keys: ["Ctrl", "E"],
    labelKey: "shortcuts.export",
    icon: <Download className="h-4 w-4" />,
    customAction: "export",
  },
  {
    keys: ["Ctrl", "P"],
    labelKey: "shortcuts.print",
    icon: <Printer className="h-4 w-4" />,
    customAction: "print",
  },
  {
    keys: ["?"],
    labelKey: "shortcuts.help",
    icon: <HelpCircle className="h-4 w-4" />,
    customAction: "help",
  },
  {
    keys: ["Esc"],
    labelKey: "common.close",
    icon: <X className="h-4 w-4" />,
    customAction: "close",
  },
];

// ─── Keyboard Shortcuts Modal Component ──────────────────────
export default function KeyboardShortcutsModal() {
  const { t, dir, isUrdu } = useTranslation();
  const { setActiveView } = useAppStore();
  const [open, setOpen] = useState(false);

  const toggleOpen = useCallback(() => {
    setOpen((prev) => !prev);
  }, []);

  // ── Execute a shortcut action ──
  const executeAction = useCallback(
    (shortcut: ShortcutDef) => {
      if (shortcut.action) {
        setActiveView(shortcut.action);
        setOpen(false);
        return;
      }

      switch (shortcut.customAction) {
        case "search":
          window.dispatchEvent(new CustomEvent("open-global-search"));
          setOpen(false);
          break;
        case "newStudent":
          setActiveView("students");
          // Dispatch event for students component to open new student dialog
          window.dispatchEvent(new CustomEvent("open-new-student-dialog"));
          setOpen(false);
          toast({
            title: t("shortcuts.newStudent"),
            description: t("nav.newStudent"),
          });
          break;
        case "export":
          window.dispatchEvent(new CustomEvent("trigger-export"));
          setOpen(false);
          toast({
            title: t("shortcuts.export"),
            description: t("students.export"),
          });
          break;
        case "print":
          window.print();
          setOpen(false);
          toast({
            title: t("shortcuts.print"),
          });
          break;
        case "help":
          toggleOpen();
          break;
        case "close":
          setOpen(false);
          break;
      }
    },
    [setActiveView, toggleOpen, t]
  );

  // ── Global keyboard listener ──
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const isMod = e.ctrlKey || e.metaKey;

      // Don't trigger shortcuts when typing in input/textarea fields
      const target = e.target as HTMLElement;
      const isInputField =
        target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.isContentEditable;

      if (isMod && e.key === "k") {
        e.preventDefault();
        window.dispatchEvent(new CustomEvent("open-global-search"));
      } else if (isMod && e.key === "n") {
        e.preventDefault();
        setActiveView("students");
        window.dispatchEvent(new CustomEvent("open-new-student-dialog"));
        toast({
          title: t("shortcuts.newStudent"),
          description: t("nav.newStudent"),
        });
      } else if (isMod && e.key === "d") {
        e.preventDefault();
        setActiveView("dashboard");
      } else if (isMod && e.key === "s" && !isInputField) {
        e.preventDefault();
        setActiveView("students");
      } else if (isMod && e.key === "e") {
        e.preventDefault();
        window.dispatchEvent(new CustomEvent("trigger-export"));
        toast({
          title: t("shortcuts.export"),
          description: t("students.export"),
        });
      } else if (isMod && e.key === "p") {
        e.preventDefault();
        window.print();
        toast({ title: t("shortcuts.print") });
      } else if (e.key === "?" && !isInputField && !isMod) {
        e.preventDefault();
        toggleOpen();
      } else if (e.key === "Escape") {
        // Close any open dialog — dispatch a general close event
        window.dispatchEvent(new CustomEvent("close-active-dialog"));
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [setActiveView, toggleOpen, t]);

  // ── Listen for open-shortcuts event ──
  useEffect(() => {
    const handleOpen = () => setOpen(true);
    window.addEventListener("open-keyboard-shortcuts", handleOpen);
    return () =>
      window.removeEventListener("open-keyboard-shortcuts", handleOpen);
  }, []);

  // ── Detect platform for displaying correct modifier key ──
  const isMac =
    typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.userAgent);
  const modKey = isMac ? "⌘" : "Ctrl";

  return (
    <>
      {/* ── FAB Button ── */}
      <Button
        variant="outline"
        size="icon"
        className={`fixed bottom-6 z-50 h-12 w-12 rounded-full shadow-lg border-emerald-200 dark:border-emerald-800 bg-background/90 backdrop-blur-sm hover:bg-emerald-50 hover:border-emerald-300 dark:hover:bg-emerald-900/30 dark:hover:border-emerald-700 transition-all hover:shadow-xl hover:scale-105 ${
          isUrdu ? "left-6" : "right-6"
        }`}
        onClick={toggleOpen}
        aria-label={t("shortcuts.title") || (isUrdu ? "کی بورڈ شارٹ کٹس" : "Keyboard Shortcuts")}
      >
        <Keyboard className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
      </Button>

      {/* ── Shortcuts Dialog ── */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent dir={dir} className="max-w-[95vw] sm:max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle style={isUrdu ? urdu : undefined} className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-100 dark:bg-emerald-900/30">
                <Keyboard className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              </div>
              {t("shortcuts.title") || (isUrdu ? "کی بورڈ شارٹ کٹس" : "Keyboard Shortcuts")}
            </DialogTitle>
            <DialogDescription style={isUrdu ? urdu : undefined}>
              {t("shortcuts.navigate") || (isUrdu ? "نیویگیشن" : "Navigation")}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-1 py-2 max-h-96 overflow-y-auto">
            {SHORTCUTS.map((shortcut) => (
              <button
                key={shortcut.keys.join("+")}
                className="flex items-center justify-between w-full p-2.5 rounded-xl hover:bg-emerald-50/60 dark:hover:bg-emerald-900/15 transition-colors group"
                onClick={() => executeAction(shortcut)}
                type="button"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-muted/50 text-muted-foreground group-hover:bg-emerald-100 dark:group-hover:bg-emerald-900/30 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                    {shortcut.icon}
                  </div>
                  <span className="text-sm font-medium text-foreground" style={isUrdu ? urdu : undefined}>
                    {t(shortcut.labelKey) || shortcut.labelKey}
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  {shortcut.keys.map((key, i) => (
                    <span key={i} className="flex items-center gap-1">
                      <kbd className="inline-flex h-6 min-w-[24px] items-center justify-center rounded-md border border-border bg-muted/50 px-1.5 text-[10px] font-mono font-medium text-muted-foreground shadow-sm">
                        {key === "Ctrl" ? modKey : key === "Esc" ? "⎋" : key === "?" ? "?" : key}
                      </kbd>
                      {i < shortcut.keys.length - 1 && (
                        <span className="text-[9px] text-muted-foreground/80 mx-0.5">+</span>
                      )}
                    </span>
                  ))}
                </div>
              </button>
            ))}
          </div>

          <div className="pt-2 border-t border-border/50">
            <p className="text-[11px] text-muted-foreground/80 text-center" style={isUrdu ? urdu : undefined}>
              {isUrdu
                ? `? دبائیں — شارٹ کٹس مدد`
                : `Press ? to toggle this help`}
            </p>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
