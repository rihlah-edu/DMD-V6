"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import {
  BookOpen,
  Star,
  Zap,
  Users,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  BookMarked,
  ClipboardCheck,
  Crown,
  Heart,
  X,
  Info,
  Target,
  CheckCircle2,
  ListChecks,
  UserCog,
  LayoutList,
  Gem,
  Lightbulb,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useTranslation } from "@/lib/i18n";

const urdu = { fontFamily: "var(--urdu-font-family)" } as const;

// ─── Render a single section ────────────────────────────────────
function SectionBlock({
  section,
  isUrdu,
}: {
  section: { heading: string | null; body?: string; points?: string[] };
  isUrdu: boolean;
}) {
  return (
    <div className="mb-3 last:mb-0">
      {section.heading && (
        <h3
          className="font-bold text-[13.5px] text-gray-900 dark:text-gray-100 mb-1.5 flex items-center gap-2"
          style={isUrdu ? urdu : undefined}
        >
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
          {section.heading}
        </h3>
      )}
      {section.body && (
        <p
          className="text-[13px] text-gray-600 dark:text-gray-400 leading-relaxed"
          style={isUrdu ? { ...urdu, lineHeight: "2" } : undefined}
        >
          {section.body}
        </p>
      )}
      {section.points && section.points.length > 0 && (
        <ul className="space-y-1.5 mt-1.5">
          {section.points.map((point, i) => (
            <li
              key={i}
              className="flex items-start gap-2 text-[13px] text-gray-700 dark:text-gray-300"
              style={isUrdu ? { ...urdu, lineHeight: "2" } : undefined}
            >
              <span className="mt-[9px] w-[5px] h-[5px] rounded-full bg-emerald-400/70 dark:bg-emerald-500/60 shrink-0" />
              <span>{point}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// ─── Main Component ─────────────────────────────────────────────
export default function AboutAppModal() {
  const { t, dir, isUrdu } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const [currentSlide, setCurrentSlide] = useState(0);
  const [isVisible, setIsVisible] = useState(false);

  // ── Touch swipe state ──
  const touchStartX = useRef(0);
  const touchStartY = useRef(0);

  // ── Build slides from i18n ──
  const slides = [
    {
      id: 1,
      icon: Info,
      iconBg: "bg-emerald-100 dark:bg-emerald-900/30",
      iconColor: "text-emerald-600 dark:text-emerald-400",
      title: t("aboutApp.aboutApp"),
      sections: [
        {
          heading: t("aboutApp.digitalMaktabDiary"),
          body: t("aboutApp.appDescription"),
        },
        {
          heading: t("aboutApp.whoIsItFor"),
          body: t("aboutApp.whoIsItForDesc"),
        },
        {
          heading: t("aboutApp.whyNeeded"),
          body: t("aboutApp.whyNeededDesc"),
        },
      ],
    },
    {
      id: 2,
      icon: Target,
      iconBg: "bg-amber-100 dark:bg-amber-900/30",
      iconColor: "text-amber-600 dark:text-amber-400",
      title: t("aboutApp.purpose"),
      sections: [
        {
          heading: null,
          points: Array.from({ length: 7 }, (_, i) => t(`aboutApp.purposePoints.${i}`)),
        },
      ],
    },
    {
      id: 3,
      icon: CheckCircle2,
      iconBg: "bg-sky-100 dark:bg-sky-900/30",
      iconColor: "text-sky-600 dark:text-sky-400",
      title: t("aboutApp.benefits"),
      sections: [
        {
          heading: null,
          points: Array.from({ length: 9 }, (_, i) => t(`aboutApp.benefitPoints.${i}`)),
        },
      ],
    },
    {
      id: 4,
      icon: ListChecks,
      iconBg: "bg-teal-100 dark:bg-teal-900/30",
      iconColor: "text-teal-600 dark:text-teal-400",
      title: t("aboutApp.howToUse"),
      sections: [
        {
          heading: t("aboutApp.gettingStarted"),
          points: Array.from({ length: 8 }, (_, i) => t(`aboutApp.howToUsePoints.${i}`)),
        },
      ],
    },
    {
      id: 5,
      icon: UserCog,
      iconBg: "bg-violet-100 dark:bg-violet-900/30",
      iconColor: "text-violet-600 dark:text-violet-400",
      title: t("aboutApp.rolesAndAccess"),
      sections: [
        {
          heading: t("aboutApp.nazimRole"),
          points: Array.from({ length: 5 }, (_, i) => t(`aboutApp.nazimRolePoints.${i}`)),
        },
        {
          heading: t("aboutApp.ustadRole"),
          points: Array.from({ length: 4 }, (_, i) => t(`aboutApp.ustadRolePoints.${i}`)),
        },
        {
          heading: t("aboutApp.mumtahinRole"),
          points: Array.from({ length: 2 }, (_, i) => t(`aboutApp.mumtahinRolePoints.${i}`)),
        },
        {
          heading: t("aboutApp.parentRole"),
          points: Array.from({ length: 2 }, (_, i) => t(`aboutApp.parentRolePoints.${i}`)),
        },
      ],
    },
    {
      id: 6,
      icon: LayoutList,
      iconBg: "bg-rose-100 dark:bg-rose-900/30",
      iconColor: "text-rose-600 dark:text-rose-400",
      title: t("aboutApp.keyFeatures"),
      sections: [
        {
          heading: t("aboutApp.dailyDiary"),
          points: Array.from({ length: 3 }, (_, i) => t(`aboutApp.dailyDiaryPoints.${i}`)),
        },
        {
          heading: t("aboutApp.attendanceFeature"),
          points: Array.from({ length: 2 }, (_, i) => t(`aboutApp.attendancePoints.${i}`)),
        },
        {
          heading: t("aboutApp.examsAndResultsFeature"),
          points: Array.from({ length: 2 }, (_, i) => t(`aboutApp.examsAndResultsPoints.${i}`)),
        },
        {
          heading: t("aboutApp.accountsFeature"),
          points: Array.from({ length: 3 }, (_, i) => t(`aboutApp.accountsPoints.${i}`)),
        },
      ],
    },
    {
      id: 7,
      icon: Gem,
      iconBg: "bg-yellow-100 dark:bg-yellow-900/30",
      iconColor: "text-yellow-600 dark:text-yellow-400",
      title: t("aboutApp.premiumFeatures"),
      sections: [
        {
          heading: null,
          body: t("aboutApp.premiumDesc"),
        },
        {
          heading: null,
          points: Array.from({ length: 8 }, (_, i) => t(`aboutApp.premiumFeaturePoints.${i}`)),
        },
        {
          heading: null,
          body: t("aboutApp.premiumContact"),
        },
      ],
    },
    {
      id: 8,
      icon: Lightbulb,
      iconBg: "bg-pink-100 dark:bg-pink-900/30",
      iconColor: "text-pink-600 dark:text-pink-400",
      title: t("aboutApp.usefulTips"),
      sections: [
        {
          heading: null,
          points: Array.from({ length: 7 }, (_, i) => t(`aboutApp.usefulTipsPoints.${i}`)),
        },
        {
          heading: null,
          body: t("aboutApp.startWithBismillah"),
        },
      ],
    },
  ];

  useEffect(() => {
    const hasSeenAbout = localStorage.getItem("dmd-about-seen");
    if (!hasSeenAbout) {
      const timer = setTimeout(() => {
        setIsOpen(true);
        setIsVisible(true);
      }, 1500);
      return () => clearTimeout(timer);
    }
  }, []);

  const handleClose = useCallback(() => {
    localStorage.setItem("dmd-about-seen", "true");
    setIsOpen(false);
  }, []);

  const handleNext = useCallback(() => {
    if (currentSlide < slides.length - 1) {
      setCurrentSlide((prev) => prev + 1);
    }
  }, [currentSlide, slides.length]);

  const handlePrev = useCallback(() => {
    if (currentSlide > 0) {
      setCurrentSlide((prev) => prev - 1);
    }
  }, [currentSlide]);

  const slide = slides[currentSlide];
  const Icon = slide.icon;
  const isLast = currentSlide === slides.length - 1;

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
          dir={dir}
          onClick={(e) => {
            if (e.target === e.currentTarget) handleClose();
          }}
        >
          <motion.div
            initial={{ scale: 0.9, opacity: 0, y: 20 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.9, opacity: 0, y: 20 }}
            transition={{ type: "spring", damping: 25, stiffness: 300 }}
            className="relative w-full max-w-lg bg-card rounded-2xl shadow-2xl overflow-hidden"
          >
            {/* Top gradient bar */}
            <div className="h-1.5 bg-gradient-to-l from-emerald-500 via-teal-500 to-emerald-600" />

            {/* Close button */}
            <button
              onClick={handleClose}
              className={`absolute top-3.5 ${isUrdu ? "left-3.5" : "right-3.5"} z-10 p-1.5 rounded-full hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors`}
            >
              <X className="w-4 h-4 text-gray-400 dark:text-gray-500" />
            </button>

            {/* Header: icon + title */}
            <div className="flex items-center gap-3 px-6 pt-5 pb-2">
              <div className={`w-11 h-11 rounded-xl ${slide.iconBg} flex items-center justify-center shrink-0`}>
                <Icon className={`w-5.5 h-5.5 ${slide.iconColor}`} />
              </div>
              <div>
                <h2
                  className="text-[15px] font-bold text-gray-900 dark:text-white"
                  style={isUrdu ? urdu : undefined}
                >
                  {slide.title}
                </h2>
                <p
                  className="text-[10px] text-muted-foreground/80 mt-0.5"
                  style={isUrdu ? urdu : undefined}
                >
                  {currentSlide + 1} / {slides.length}
                </p>
              </div>
            </div>

            {/* Divider */}
            <div className="mx-6 h-px bg-gray-100 dark:bg-gray-800" />

            {/* Slide content - with touch swipe */}
            <div
              className="px-6 pt-3 pb-2"
              onTouchStart={(e) => {
                touchStartX.current = e.touches[0].clientX;
                touchStartY.current = e.touches[0].clientY;
              }}
              onTouchEnd={(e) => {
                const diffX = e.changedTouches[0].clientX - touchStartX.current;
                const diffY = Math.abs(e.changedTouches[0].clientY - touchStartY.current);
                if (Math.abs(diffX) > 50 && Math.abs(diffX) > diffY * 1.5) {
                  if (isUrdu) {
                    // RTL: swipe left = next, swipe right = previous
                    if (diffX < 0) handleNext();
                    else handlePrev();
                  } else {
                    // LTR: swipe left = next, swipe right = previous
                    if (diffX < 0) handleNext();
                    else handlePrev();
                  }
                }
              }}
            >
              <div className="min-h-[320px] max-h-[320px] overflow-y-auto custom-scrollbar pl-1">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={slide.id}
                    initial={{ opacity: 0, x: isUrdu ? 15 : -15 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: isUrdu ? -15 : 15 }}
                    transition={{ duration: 0.2 }}
                  >
                    {slide.sections.map((section, i) => (
                      <SectionBlock key={i} section={section} isUrdu={isUrdu} />
                    ))}
                  </motion.div>
                </AnimatePresence>
              </div>
            </div>

            {/* Progress dots + navigation */}
            <div className="px-6 pt-1 pb-3">
              {/* Progress dots */}
              <div className="flex items-center justify-center gap-1.5 pb-3">
                {slides.map((_, i) => (
                  <button
                    key={i}
                    onClick={() => setCurrentSlide(i)}
                    className={`h-1.5 rounded-full transition-all duration-300 ${
                      i === currentSlide
                        ? "w-6 bg-emerald-500 dark:bg-emerald-600"
                        : "w-1.5 bg-gray-300 dark:bg-gray-700 hover:bg-gray-400 dark:hover:bg-gray-600"
                    }`}
                  />
                ))}
              </div>

              {/* Navigation buttons */}
              <div className="flex items-center justify-between">
                <button
                  onClick={handlePrev}
                  disabled={currentSlide === 0}
                  className="flex items-center gap-1 text-[13px] text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                  style={isUrdu ? urdu : undefined}
                >
                  {isUrdu ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
                  {t("aboutApp.previous")}
                </button>

                {isLast ? (
                  <button
                    onClick={handleClose}
                    className="flex items-center gap-1.5 px-5 py-2 bg-emerald-600 dark:bg-emerald-700 hover:bg-emerald-700 dark:hover:bg-emerald-600 text-white text-[13px] font-medium rounded-lg transition-colors shadow-sm shadow-emerald-600/20"
                    style={isUrdu ? urdu : undefined}
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    {t("aboutApp.start")}
                  </button>
                ) : (
                  <button
                    onClick={handleNext}
                    className="flex items-center gap-1 text-[13px] text-emerald-600 hover:text-emerald-700 dark:text-emerald-400 dark:hover:text-emerald-300 font-medium transition-colors"
                    style={isUrdu ? urdu : undefined}
                  >
                    {t("aboutApp.next")}
                    {isUrdu ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                  </button>
                )}
              </div>
            </div>

            {/* Designer credit — 50% transparent */}
            <div className="border-t border-gray-100 dark:border-gray-800 px-6 py-2">
              <p
                className="text-center text-[10px] opacity-50 text-gray-500 dark:text-gray-400 select-none"
                style={isUrdu ? { ...urdu, letterSpacing: "0.5px" } : { letterSpacing: "0.5px" }}
              >
                {t("common.designerCredit")}
              </p>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
