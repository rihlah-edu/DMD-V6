"use client";

import { useState, useEffect, useCallback } from "react";
import { useSession } from "next-auth/react";
import { useTranslation } from "@/lib/i18n";
import { useAppStore } from "@/lib/store";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Bell, BellRing, GraduationCap, ClipboardCheck, FileCheck, Megaphone, BookOpen, UserCheck, Clock } from "lucide-react";
import { cachedFetch } from "@/lib/data-cache";

const urdu = { fontFamily: "var(--urdu-font-family)" } as const;

interface Activity {
  id: string;
  type: "STUDENT_ADDED" | "ATTENDANCE_MARKED" | "EXAM_CREATED" | "ANNOUNCEMENT" | "CLASS_CREATED" | "TEACHER_ADDED";
  title: string;
  description?: string;
  timestamp: string;
  icon?: string;
}

export default function NotificationCenter() {
  const { data: session } = useSession();
  const { t, dir, isUrdu } = useTranslation();
  const [activities, setActivities] = useState<Activity[]>([]);
  const [loading, setLoading] = useState(false);
  const [isOpen, setIsOpen] = useState(false);

  const user = session?.user as any;
  const madrasaId = user?.madrasaId || "";

  const fetchActivities = useCallback(async () => {
    if (!madrasaId) return;
    setLoading(true);
    try {
      const { data } = await cachedFetch<{ activities: Activity[] }>(`/api/activities?madrasaId=${madrasaId}`, { madrasaId });
      setActivities(data.activities || []);
    } catch {
      // silent - activities are nice-to-have
    } finally {
      setLoading(false);
    }
  }, [madrasaId]);

  useEffect(() => {
    if (isOpen) fetchActivities();
  }, [isOpen, fetchActivities]);

  // Count unread (activities from last 24 hours that haven't been seen)
  const unreadCount = activities.filter(a => {
    const ts = new Date(a.timestamp).getTime();
    const dayAgo = Date.now() - 24 * 60 * 60 * 1000;
    return ts > dayAgo;
  }).length;

  const getIcon = (type: string) => {
    switch (type) {
      case "STUDENT_ADDED": return <GraduationCap className="h-4 w-4" />;
      case "ATTENDANCE_MARKED": return <ClipboardCheck className="h-4 w-4" />;
      case "EXAM_CREATED": return <FileCheck className="h-4 w-4" />;
      case "ANNOUNCEMENT": return <Megaphone className="h-4 w-4" />;
      case "CLASS_CREATED": return <BookOpen className="h-4 w-4" />;
      case "TEACHER_ADDED": return <UserCheck className="h-4 w-4" />;
      default: return <Clock className="h-4 w-4" />;
    }
  };

  const getIconBg = (type: string) => {
    switch (type) {
      case "STUDENT_ADDED": return "bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400";
      case "ATTENDANCE_MARKED": return "bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400";
      case "EXAM_CREATED": return "bg-amber-100 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400";
      case "ANNOUNCEMENT": return "bg-purple-100 dark:bg-purple-900/30 text-purple-600 dark:text-purple-400";
      case "CLASS_CREATED": return "bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400";
      case "TEACHER_ADDED": return "bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400";
      default: return "bg-gray-100 dark:bg-gray-800 text-gray-500";
    }
  };

  const formatTime = (ts: string) => {
    const diff = Date.now() - new Date(ts).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return isUrdu ? "ابھی" : "Just now";
    if (mins < 60) return isUrdu ? `${mins} منٹ پہلے` : `${mins}m ago`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return isUrdu ? `${hours} گھنٹے پہلے` : `${hours}h ago`;
    const days = Math.floor(hours / 24);
    if (days < 7) return isUrdu ? `${days} دن پہلے` : `${days}d ago`;
    return new Date(ts).toLocaleDateString(isUrdu ? "ur-PK" : "en-US", { month: "short", day: "numeric" });
  };

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger asChild>
        <button
          className="relative flex items-center justify-center h-9 w-9 rounded-lg bg-muted/50 hover:bg-muted/80 text-muted-foreground hover:text-foreground transition-all duration-200 dark:bg-muted/30 dark:hover:bg-muted/60"
          aria-label={t("notifications.title") || "Notifications"}
        >
          {unreadCount > 0 ? (
            <BellRing className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          ) : (
            <Bell className="h-4 w-4" />
          )}
          {unreadCount > 0 && (
            <span className="absolute -top-1 -right-1 flex items-center justify-center h-4 min-w-[16px] px-1 rounded-full bg-red-500 text-white text-[9px] font-bold notification-dot">
              {unreadCount > 9 ? "9+" : unreadCount}
            </span>
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent
        align={isUrdu ? "start" : "end"}
        className="w-[calc(100vw-2rem)] sm:w-[340px] p-0 rounded-2xl shadow-xl border-0 overflow-hidden"
        dir={dir}
      >
        {/* Header */}
        <div className="px-4 py-3 bg-muted/30 border-b">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold" style={isUrdu ? urdu : undefined}>
              {t("notifications.title") || (isUrdu ? "اطلاعات" : "Notifications")}
            </h3>
            {unreadCount > 0 && (
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400">
                {unreadCount} {isUrdu ? "نئی" : "new"}
              </span>
            )}
          </div>
        </div>

        {/* Activities List */}
        <ScrollArea className="max-h-[360px]">
          {loading ? (
            <div className="p-6 text-center">
              <div className="flex items-center justify-center gap-2 text-muted-foreground text-xs">
                <div className="h-3 w-3 rounded-full border-2 border-muted-foreground/30 border-t-muted-foreground animate-spin" />
                {isUrdu ? "لوڈ ہو رہا ہے..." : "Loading..."}
              </div>
            </div>
          ) : activities.length === 0 ? (
            <div className="p-8 text-center">
              <div className="empty-state-icon mb-3">
                <Bell className="h-6 w-6 text-muted-foreground/70" />
              </div>
              <p className="text-xs text-muted-foreground" style={isUrdu ? urdu : undefined}>
                {isUrdu ? "ابھی کوئی اطلاع نہیں" : "No notifications yet"}
              </p>
            </div>
          ) : (
            <div className="py-1">
              {activities.map((activity, idx) => (
                <div key={activity.id}>
                  <div className="flex items-start gap-3 px-4 py-3 hover:bg-muted/30 transition-colors cursor-default">
                    <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${getIconBg(activity.type)}`}>
                      {getIcon(activity.type)}
                    </div>
                    <div className="flex-1 min-w-0 space-y-0.5">
                      <p className="text-xs font-semibold text-foreground leading-snug" style={isUrdu ? urdu : undefined}>
                        {activity.title}
                      </p>
                      {activity.description && (
                        <p className="text-[11px] text-muted-foreground leading-relaxed truncate" style={isUrdu ? urdu : undefined}>
                          {activity.description}
                        </p>
                      )}
                      <p className="text-[10px] text-muted-foreground/80" dir="ltr">
                        {formatTime(activity.timestamp)}
                      </p>
                    </div>
                  </div>
                  {idx < activities.length - 1 && <Separator className="mx-4 opacity-40" />}
                </div>
              ))}
            </div>
          )}
        </ScrollArea>

        {/* Footer */}
        {activities.length > 0 && (
          <div className="px-4 py-2.5 border-t bg-muted/20">
            <p className="text-[10px] text-muted-foreground/80 text-center" style={isUrdu ? urdu : undefined}>
              {isUrdu ? "حالیہ سرگرمیاں" : "Recent activities"}
            </p>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}
