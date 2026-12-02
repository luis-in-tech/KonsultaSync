"use client";

import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, HelpCircle, X } from "lucide-react";
import { useKonsulta } from "@/context/KonsultaContext";

interface TourStep {
  titleEn: string;
  titleFil: string;
  bodyEn: string;
  bodyFil: string;
}

const TOUR_STEPS_BY_ROUTE: Record<string, readonly TourStep[]> = {
  "/": [
    {
      titleEn: "Welcome to your Home hub",
      titleFil: "Maligayang pagdating sa KonsultaSync",
      bodyEn:
        "Use the big colored cards in the middle to add a patient, fix flagged records, or view all health records.",
      bodyFil:
        "Gamitin po ang malalaking card sa gitna upang magtala ng pasyente, mag-ayos ng kulang na detalye, o tingnan ang lahat ng rekord.",
    },
    {
      titleEn: "Offline-first means zero lost work",
      titleFil: "Gumagana kahit walang internet",
      bodyEn:
        "Even when the top badge says Offline, every check-up you save is encrypted and kept safely on this device until you sync.",
      bodyFil:
        "Kahit naka-Offline sa itaas, ligtas na naka-save at naka-encrypt sa device ang bawat check-up hanggang sa maipadala kapag may internet na.",
    },
    {
      titleEn: "Need larger icons & clearer spacing?",
      titleFil: "Kailangan ng mas malaking letra at icon?",
      bodyEn:
        "Tap Easy-Read (Aa) at the top or in the banner to turn on dyslexia-friendly Lexend font, wider letter spacing, and larger icons.",
      bodyFil:
        "Pindutin po ang Easy-Read (Aa) upang lumaki ang mga icon at lumuwag ang pagitan ng mga letra para mas madaling basahin.",
    },
  ],
  "/intake": [
    {
      titleEn: "4 simple steps to log a visit",
      titleFil: "4 na simpleng hakbang sa pagtala",
      bodyEn:
        "Fill in patient details including Birthday and Sex first, then vitals (BP, weight, height, sugar), illness/medicines, and save.",
      bodyFil:
        "Ilagay po muna ang pangalan, petsa ng kapanganakan, kasarian, at address, sunod ang vital signs, sakit at gamot, saka i-save.",
    },
    {
      titleEn: "One-tap demo fill for quick testing",
      titleFil: "Mabilisang sample button",
      bodyEn:
        "Tap Quick-fill sample at the top right to see how a complete Konsulta record looks before saving.",
      bodyFil:
        "Pindutin po ang Maglagay ng halimbawa sa itaas kung nais ninyong makita agad ang kompletong rekord.",
    },
  ],
  "/sync": [
    {
      titleEn: "Follow the 3-step sending process",
      titleFil: "Sundin ang 3 hakbang sa pagpapadala",
      bodyEn:
        "Step 1: Fix any red flagged records using Auto-rectify or Edit. Step 2: Switch to Online. Step 3: Tap Send all to PhilHealth.",
      bodyFil:
        "Hakbang 1: Ayusin ang may pulang babala. Hakbang 2: Kumonekta sa internet. Hakbang 3: Ipadala lahat sa PhilHealth.",
    },
    {
      titleEn: "One-click mistake repair",
      titleFil: "Isang pindot na pag-aayos",
      bodyEn:
        "Click Auto-rectify & re-encrypt on flagged records to automatically fix PhilHealth PIN digits, missing BP, and split ICD-10 codes.",
      bodyFil:
        "Pindutin po ang Auto-rectify upang awtomatikong maitama ang PhilHealth PIN, kulang na BP, at code ng sakit.",
    },
  ],
  "/claims": [
    {
      titleEn: "Search and inspect any record",
      titleFil: "Hanapin at suriin ang bawat rekord",
      bodyEn:
        "Filter records by status, barangay, or tranche, then select any row or card to inspect its encrypted PECWS 3.0 XML payload.",
      bodyFil:
        "Salain po ang mga rekord ayon sa barangay o estado, at pindutin ang bawat rekord upang makita ang kompletong detalye at naka-encrypt na XML.",
    },
  ],
  "/audit": [
    {
      titleEn: "Zero-knowledge privacy ledger",
      titleFil: "Tala ng seguridad at privacy",
      bodyEn:
        "Verify that patient names are encrypted with AES-256-GCM before leaving this device, compliant with RA 10173.",
      bodyFil:
        "Dito po makikita na naka-encrypt muna ang bawat pangalan bago umalis sa device ayon sa Data Privacy Act (RA 10173).",
    },
  ],
  "/portal": [
    {
      titleEn: "Your free ₱1,700 Konsulta benefit",
      titleFil: "Inyong libreng ₱1,700 benepisyo",
      bodyEn:
        "Check if your annual check-up is recorded, review your blood pressure and blood sugar, and see your free lab tests and medicines.",
      bodyFil:
        "Tingnan po rito kung nakatala na ang inyong taunang check-up, resulta ng presyon at asukal, mga laboratoryo, at libreng gamot.",
    },
  ],
  "/login": [
    {
      titleEn: "Tap your role to begin",
      titleFil: "Piliin po ang inyong tungkulin",
      bodyEn:
        "Patients can view check-ups, Barangay Workers can record visits offline, and RHU staff can fix and send PhilHealth claims.",
      bodyFil:
        "Piliin po kung kayo ay Pasyente, Barangay Health Worker, o Kawani ng RHU. Maaari ring buksan ang Easy-Read (Aa) sa itaas.",
    },
  ],
  "/signup": [
    {
      titleEn: "Choose your role first",
      titleFil: "Piliin po muna ang inyong tungkulin",
      bodyEn:
        "Tap Patient, Barangay Health Worker, RHU Encoder, or MHO Admin, then allow Location Services on Step 2 to pinpoint your exact address automatically.",
      bodyFil:
        "Piliin po kung kayo ay Pasyente, Barangay Health Worker, RHU Encoder, o Pinuno ng RHU, at payagan ang Location Services sa Hakbang 2 upang awtomatikong mapunan ang inyong address.",
    },
  ],
};

const TOUR_STORAGE_KEY = "konsultasync_tour_seen_v1";

function readSeenRoutes(): Record<string, boolean> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(TOUR_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, boolean>) : {};
  } catch {
    return {};
  }
}

function markRouteSeen(route: string): void {
  if (typeof window === "undefined") return;
  try {
    const current = readSeenRoutes();
    current[route] = true;
    window.localStorage.setItem(TOUR_STORAGE_KEY, JSON.stringify(current));
  } catch {
    // Ignore storage issues
  }
}

export function TutorialBubble({ route }: { route: string }) {
  const { language, tourRequestCount } = useKonsulta();
  const fil = language === "fil";

  const steps = useMemo(
    () => TOUR_STEPS_BY_ROUTE[route] ?? TOUR_STEPS_BY_ROUTE["/"],
    [route]
  );

  const [isOpen, setIsOpen] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);
  const [supportsNativePopover, setSupportsNativePopover] = useState(true);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const dismissButtonRef = useRef<HTMLButtonElement | null>(null);
  const lastHandledRequestRef = useRef(tourRequestCount);
  const titleId = useId();

  useEffect(() => {
    const hasPopover =
      typeof HTMLElement !== "undefined" &&
      Object.hasOwn(HTMLElement.prototype, "popover");
    queueMicrotask(() => {
      setSupportsNativePopover(hasPopover);
      setStepIndex(0);
      const seen = readSeenRoutes();
      if (!seen[route]) {
        setIsOpen(true);
      } else {
        setIsOpen(false);
      }
    });
  }, [route]);

  useEffect(() => {
    if (tourRequestCount > lastHandledRequestRef.current) {
      lastHandledRequestRef.current = tourRequestCount;
      queueMicrotask(() => {
        setStepIndex(0);
        setIsOpen(true);
        window.requestAnimationFrame(() => {
          dismissButtonRef.current?.focus();
        });
      });
    }
  }, [tourRequestCount]);

  useEffect(() => {
    const el = popoverRef.current;
    if (!el || !supportsNativePopover) return;
    try {
      if (isOpen && !el.matches(":popover-open")) {
        el.showPopover();
      } else if (!isOpen && el.matches(":popover-open")) {
        el.hidePopover();
      }
    } catch {
      // Ignore transient popover state errors
    }
  }, [isOpen, supportsNativePopover]);

  const handleClose = () => {
    markRouteSeen(route);
    setIsOpen(false);
  };

  const activeStep = steps[stepIndex] ?? steps[0];
  const isFirst = stepIndex === 0;
  const isLast = stepIndex >= steps.length - 1;

  if (!isOpen && !supportsNativePopover) {
    return null;
  }

  return (
    <div
      ref={popoverRef}
      popover={supportsNativePopover ? "manual" : undefined}
      role="dialog"
      aria-labelledby={titleId}
      aria-hidden={!isOpen}
      className={
        supportsNativePopover
          ? "tour-popover"
          : "fixed right-3 bottom-20 z-45 w-[min(22.5rem,calc(100dvw-1.5rem))] rounded-2xl border border-teal-200 bg-white p-4 text-stone-900 shadow-xl sm:right-5 sm:bottom-5"
      }
    >
      <div className="flex items-start justify-between gap-2.5">
        <div className="flex min-w-0 items-center gap-2">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-teal-700 text-white">
            <HelpCircle className="h-4 w-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-teal-800">
              {fil ? "Gabay" : "Quick Guide"} · {stepIndex + 1}/{steps.length}
            </p>
            <h2
              id={titleId}
              className="text-sm font-semibold text-stone-950 sm:text-base"
            >
              {fil ? activeStep.titleFil : activeStep.titleEn}
            </h2>
          </div>
        </div>

        <button
          ref={dismissButtonRef}
          type="button"
          onClick={handleClose}
          aria-label={fil ? "Isara ang gabay" : "Close quick guide"}
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-stone-500 hover:bg-stone-100 hover:text-stone-950"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <p className="mt-2.5 text-sm leading-relaxed text-stone-700">
        {fil ? activeStep.bodyFil : activeStep.bodyEn}
      </p>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-stone-100 pt-3">
        <div className="flex items-center gap-1" aria-hidden="true">
          {steps.map((s, idx) => (
            <span
              key={s.titleEn}
              className={`h-2 rounded-full transition-all ${
                idx === stepIndex ? "w-5 bg-teal-700" : "w-2 bg-stone-300"
              }`}
            />
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          {!isFirst && (
            <button
              type="button"
              onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
              className="inline-flex min-h-9 items-center gap-1 rounded-xl border border-stone-200 bg-white px-2.5 py-1 text-xs font-semibold text-stone-700 hover:bg-stone-50"
            >
              <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
              {fil ? "Bumalik" : "Back"}
            </button>
          )}
          {!isLast ? (
            <button
              type="button"
              onClick={() =>
                setStepIndex((i) => Math.min(steps.length - 1, i + 1))
              }
              className="inline-flex min-h-9 items-center gap-1 rounded-xl bg-teal-700 px-3 py-1 text-xs font-semibold text-white hover:bg-teal-800"
            >
              {fil ? "Susunod" : "Next tip"}
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleClose}
              className="inline-flex min-h-9 items-center rounded-xl bg-teal-700 px-3.5 py-1 text-xs font-semibold text-white hover:bg-teal-800"
            >
              {fil ? "Ayos po, salamat" : "Got it"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
