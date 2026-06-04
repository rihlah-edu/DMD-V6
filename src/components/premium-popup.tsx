"use client";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Crown, MessageCircle, Lock, BookOpen, FileCheck, Trophy, FileText, CalendarOff, Settings, Users } from "lucide-react";
import { useAppStore } from "@/lib/store";
import { useTranslation } from "@/lib/i18n";

const urdu = { fontFamily: "var(--urdu-font-family)" } as const;

export default function PremiumPopup() {
  const { premiumPopupOpen, premiumPopupFeature, closePremiumPopup } =
    useAppStore();
  const { t, dir, isUrdu } = useTranslation();

  const premiumFeatures = [
    { icon: <BookOpen className="h-3.5 w-3.5" />, text: t("premiumPopup.unlimitedClasses") },
    { icon: <FileCheck className="h-3.5 w-3.5" />, text: t("premiumPopup.examsAndResults") },
    { icon: <FileText className="h-3.5 w-3.5" />, text: t("premiumPopup.reports") },
    { icon: <CalendarOff className="h-3.5 w-3.5" />, text: t("premiumPopup.holidayManagement") },
    { icon: <Settings className="h-3.5 w-3.5" />, text: t("premiumPopup.settingsAndBackup") },
    { icon: <Users className="h-3.5 w-3.5" />, text: t("premiumPopup.parentAccess") },
    { icon: <Crown className="h-3.5 w-3.5" />, text: t("premiumPopup.premiumBadge") },
  ];

  return (
    <Dialog open={premiumPopupOpen} onOpenChange={(open) => !open && closePremiumPopup()}>
      <DialogContent className="max-w-[95vw] sm:max-w-md rounded-2xl overflow-hidden" dir={dir}>
        {/* Gradient top accent */}
        <div className="h-1.5 bg-gradient-to-l from-amber-400 via-amber-500 to-yellow-400" />
        
        <DialogHeader className="items-center text-center pt-2">
          <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-100 to-amber-200 dark:from-amber-900/40 dark:to-amber-800/30 shadow-lg shadow-amber-200/50 dark:shadow-amber-900/20">
            <Crown className="h-8 w-8 text-amber-600 dark:text-amber-400" />
          </div>
          <DialogTitle
            className="text-xl font-bold"
            style={isUrdu ? urdu : undefined}
          >
            {t("premiumPopup.title")}
          </DialogTitle>
          <DialogDescription
            className="text-base leading-relaxed"
            style={isUrdu ? urdu : undefined}
          >
            <span className="font-semibold text-foreground">{premiumPopupFeature}</span>{" "}
            {t("premiumPopup.description")}
          </DialogDescription>
        </DialogHeader>

        {/* Features preview */}
        <div
          className="rounded-xl border bg-gradient-to-br from-amber-50/50 to-amber-100/30 dark:from-amber-900/10 dark:to-amber-800/10 p-4 space-y-2.5"
          style={isUrdu ? urdu : undefined}
        >
          <p className="text-xs font-bold text-amber-700 dark:text-amber-400 mb-2">{t("premiumPopup.includedInPremium")}</p>
          {premiumFeatures.map((f, i) => (
            <div key={i} className="flex items-center gap-3 text-sm">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-amber-100 dark:bg-amber-900/30">
                {f.icon}
              </div>
              <span className="text-amber-800 dark:text-amber-300">{f.text}</span>
            </div>
          ))}
        </div>

        <DialogFooter className="flex-col gap-2.5 sm:flex-col">
          <a
            href="https://wa.me/923394115114"
            target="_blank"
            rel="noopener noreferrer"
            className="w-full"
          >
            <Button
              className="w-full gap-2.5 bg-gradient-to-l from-emerald-600 to-emerald-500 hover:from-emerald-700 hover:to-emerald-600 text-white h-12 rounded-2xl shadow-md shadow-emerald-200 dark:shadow-emerald-900/30 text-base font-medium"
              style={isUrdu ? urdu : undefined}
            >
              <MessageCircle className="h-5 w-5" />
              {t("common.whatsappContact")}
            </Button>
          </a>
          <Button
            variant="outline"
            className="w-full rounded-2xl h-10"
            onClick={closePremiumPopup}
            style={isUrdu ? urdu : undefined}
          >
            {t("common.close")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
