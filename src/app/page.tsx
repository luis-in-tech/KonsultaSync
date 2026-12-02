"use client";

import React, { useEffect, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLiveQuery } from "dexie-react-hooks";
import {
  ArrowRight,
  CheckCircle2,
  ClipboardPlus,
  Eye,
  FileText,
  HelpCircle,
  Lock,
  RefreshCw,
  ShieldCheck,
  TriangleAlert,
} from "lucide-react";
import { ClaimStatusBadge } from "@/components/StatusBadges";
import { useKonsulta } from "@/context/KonsultaContext";
import { hasPermission, ROLE_META } from "@/lib/auth";
import { getDb } from "@/lib/db";
import {
  ANNUAL_CAPITATION_PHP,
  KONSULTASYNC_FEE_PHP,
  RHU_MEYCAUAYAN_CONFIG,
} from "@/lib/philhealth-validator";
import { useDecryptedEncounters } from "@/lib/useDecryptedEncounters";

interface Tile {
  href: string;
  stepTag: string;
  title: string;
  desc: string;
  cta: string;
  icon: React.ComponentType<React.SVGProps<SVGSVGElement>>;
  tone: string;
  badge?: string;
}

export default function HomePage() {
  const router = useRouter();
  const {
    isReady,
    user,
    language,
    isDyslexiaMode,
    toggleDyslexiaMode,
    openTutorial,
    vaultPassphrase,
    isVaultUnlocked,
    openUnlockModal,
  } = useKonsulta();

  const fil = language === "fil";
  const t = (en: string, tl: string) => (fil ? tl : en);

  useEffect(() => {
    if (user?.role === "PATIENT") {
      router.replace("/portal");
    }
  }, [user, router]);

  const encounters = useLiveQuery(async () => {
    const db = getDb();
    if (!db) return [];
    const all = await db.encounters.toArray();
    return all.sort(
      (a, b) =>
        new Date(b.encounterDate).getTime() - new Date(a.encounterDate).getTime()
    );
  }, [isReady]);

  const decryptedMap = useDecryptedEncounters(encounters, vaultPassphrase);

  const stats = useMemo(() => {
    const rows = encounters ?? [];
    const sent = rows.filter(
      (r) => r.status === "SUBMITTED" || r.status === "PAID"
    );
    const waiting = rows.filter((r) => r.status === "OFFLINE_QUEUED");
    const broken = rows.filter((r) => r.status === "VALIDATION_ERROR");
    const sum = (list: typeof rows) =>
      list.reduce((acc, r) => acc + r.capitationAmountPhp, 0);
    const pct =
      rows.length > 0 ? Math.round((sent.length / rows.length) * 100) : 0;
    return {
      total: rows.length,
      sentCount: sent.length,
      waitingCount: waiting.length,
      brokenCount: broken.length,
      sentPhp: sum(sent),
      waitingPhp: sum(waiting),
      brokenPhp: sum(broken),
      progressPct: pct,
      preventedCount: rows.filter(
        (r) => r.status === "VALIDATION_ERROR" || r.wasRectified
      ).length,
      recent: rows.slice(0, 6),
    };
  }, [encounters]);

  if (!user || user.role === "PATIENT") {
    return null;
  }

  const firstName = user.fullName.split(" ")[0]?.replace(/[,.]/g, "") ?? "";
  const showMoney = hasPermission(user.role, "view_lgu_dashboard");
  const canViewClaims = hasPermission(user.role, "view_all_claims");
  const canIntake = hasPermission(user.role, "intake_patient");
  const needsAttention = stats.brokenCount + stats.waitingCount;

  const tiles: Tile[] = [];
  if (canIntake) {
    tiles.push({
      href: "/intake",
      stepTag: t("Step 1", "Hakbang 1"),
      title: t("Add a new patient", "Magtala ng bagong pasyente"),
      desc: t(
        "Record a patient's birthday, vitals, and medicines offline.",
        "Itala ang petsa ng kapanganakan, presyon, at gamot kahit walang internet."
      ),
      cta: t("Start intake", "Simulan"),
      icon: ClipboardPlus,
      tone: "bg-emerald-600",
    });
  }
  if (hasPermission(user.role, "rectify_and_sync")) {
    tiles.push({
      href: "/sync",
      stepTag: t("Step 2", "Hakbang 2"),
      title: t("Fix mistakes & send", "Ayusin at ipadala"),
      desc: t(
        "Check errors in one tap and send records to PhilHealth.",
        "Suriin at itama ang mga detalye sa isang pindot bago ipadala sa PhilHealth."
      ),
      cta: t("Open queue", "Tingnan"),
      icon: RefreshCw,
      tone: "bg-amber-500",
      badge:
        needsAttention > 0
          ? t(`${needsAttention} to do`, `${needsAttention} aasikasuhin`)
          : undefined,
    });
  }
  if (canViewClaims) {
    tiles.push({
      href: "/claims",
      stepTag: t("Records", "Rekord"),
      title: t("All records", "Lahat ng rekord"),
      desc: t(
        "Search every patient visit and view eClaims 3.0 XML.",
        "Hanapin ang bawat pasyente at tingnan ang kumpletong detalye."
      ),
      cta: t("Browse list", "Buksan"),
      icon: FileText,
      tone: "bg-sky-600",
    });
  }
  if (hasPermission(user.role, "view_audit")) {
    tiles.push({
      href: "/audit",
      stepTag: t("Privacy", "Seguridad"),
      title: t("Safety log", "Tala ng seguridad"),
      desc: t(
        "Confirm RA 10173 encryption and inspect audit events.",
        "Tiyaking naka-encrypt at protektado ang impormasyon ng bawat pasyente."
      ),
      cta: t("View log", "Suriin"),
      icon: ShieldCheck,
      tone: "bg-violet-600",
    });
  }

  const renderManagerNumbersGrid = () => (
    <dl className="grid grid-cols-1 gap-3.5 text-sm sm:grid-cols-2 pc:grid-cols-4">
      <div className="rounded-xl bg-stone-50 p-3.5">
        <dt className="text-xs text-stone-500">
          {t("Registered citizens", "Nakarehistro sa RHU")}
        </dt>
        <dd className="tabular-nums mt-1 text-lg font-semibold text-stone-950">
          {RHU_MEYCAUAYAN_CONFIG.empaneledCitizens.toLocaleString("en-PH")}
        </dd>
      </div>
      <div className="rounded-xl bg-stone-50 p-3.5">
        <dt className="text-xs text-stone-500">
          {t("Yearly PhilHealth budget", "Taunang badyet mula PhilHealth")}
        </dt>
        <dd className="tabular-nums mt-1 text-lg font-semibold text-stone-950">
          ₱
          {RHU_MEYCAUAYAN_CONFIG.annualCapitationPoolPhp.toLocaleString("en-PH")}
        </dd>
        <dd className="mt-0.5 text-xs text-stone-500">
          ₱{ANNUAL_CAPITATION_PHP.toLocaleString("en-PH")}{" "}
          {t("per person", "bawat tao")}
        </dd>
      </div>
      <div className="rounded-xl bg-stone-50 p-3.5">
        <dt className="text-xs text-stone-500">
          {t("KonsultaSync fee earned", "Nakolektang fee ng KonsultaSync")}
        </dt>
        <dd className="tabular-nums mt-1 text-lg font-semibold text-stone-950">
          ₱{(stats.sentCount * KONSULTASYNC_FEE_PHP).toLocaleString("en-PH")}
        </dd>
        <dd className="mt-0.5 text-xs text-stone-500">
          ₱{KONSULTASYNC_FEE_PHP} {t("per sent record", "bawat rekord")}
        </dd>
      </div>
      <div className="rounded-xl bg-stone-50 p-3.5">
        <dt className="text-xs text-stone-500">
          {t("Mistakes caught early", "Mga maling naagapan")}
        </dt>
        <dd className="tabular-nums mt-1 text-lg font-semibold text-stone-950">
          {stats.preventedCount}
        </dd>
      </div>
    </dl>
  );

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* Full-Width Balanced Hero Banner (fills whitespace with live summary + quick accessibility toggles) */}
      <section className="rounded-3xl bg-gradient-to-br from-teal-800 via-teal-700 to-emerald-600 p-5 text-white shadow-sm sm:p-7 pc:p-8">
        <div className="grid grid-cols-1 items-center gap-5 lg:grid-cols-12">
          <div className="space-y-2.5 lg:col-span-7">
            <p className="text-sm font-medium text-teal-100 sm:text-base">
              {t("Hello", "Magandang araw po")}, {firstName}! ·{" "}
              {RHU_MEYCAUAYAN_CONFIG.facilityName}
            </p>
            <h1 className="hero-title font-semibold tracking-tight">
              {needsAttention > 0
                ? t(
                    `You have ${needsAttention} record${needsAttention === 1 ? "" : "s"} needing attention`,
                    `May ${needsAttention} rekord po na kailangang asikasuhin`
                  )
                : t(
                    "All patient records are up to date!",
                    "Maayos at updated na po ang lahat ng rekord!"
                  )}
            </h1>
            <p className="text-sm text-teal-50/95 sm:text-base">
              {fil ? ROLE_META[user.role].labelFil : ROLE_META[user.role].label} ·{" "}
              {t("Barangay", "Barangay")} {user.barangay}
            </p>

            <div className="flex flex-wrap items-center gap-2 pt-1.5">
              <button
                type="button"
                onClick={openTutorial}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-white/15 px-3.5 py-1.5 text-xs font-semibold text-white ring-1 ring-white/25 hover:bg-white/25 sm:text-sm"
              >
                <HelpCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{t("How to use this page", "Gabay sa paggamit")}</span>
              </button>

              <button
                type="button"
                aria-pressed={isDyslexiaMode}
                onClick={toggleDyslexiaMode}
                className={`inline-flex min-h-10 items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold ring-1 transition-colors sm:text-sm ${
                  isDyslexiaMode
                    ? "bg-white text-teal-900 ring-white"
                    : "bg-white/15 text-white ring-white/25 hover:bg-white/25"
                }`}
              >
                <Eye className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  {isDyslexiaMode
                    ? t("Dyslexia Mode: ON", "Easy-Read: BUKAS")
                    : t("Easy-Read / Dyslexia Mode", "Easy-Read / Dyslexia")}
                </span>
              </button>
            </div>
          </div>

          <div className="rounded-2xl bg-white/12 p-4 ring-1 ring-white/20 backdrop-blur-xs sm:p-5 lg:col-span-5">
            <div className="flex items-center justify-between gap-2 text-xs font-semibold uppercase tracking-wide text-teal-100">
              <span>{t("RHU Filing Progress", "Progreso ngayong araw")}</span>
              <span className="tabular-nums font-mono text-sm text-white">
                {stats.progressPct}% {t("sent", "naipadala")}
              </span>
            </div>

            <div className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-white/20">
              <div
                className="h-full rounded-full bg-white transition-all duration-300"
                style={{ width: `${stats.progressPct}%` }}
              />
            </div>

            <div className="mt-4 grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl bg-white/10 px-2 py-2">
                <p className="tabular-nums text-lg font-semibold text-white">
                  {stats.sentCount}
                </p>
                <p className="text-xs text-teal-100">{t("Sent", "Naipadala")}</p>
              </div>
              <div className="rounded-xl bg-white/10 px-2 py-2">
                <p className="tabular-nums text-lg font-semibold text-white">
                  {stats.waitingCount}
                </p>
                <p className="text-xs text-teal-100">{t("Queued", "Naka-pila")}</p>
              </div>
              <div className="rounded-xl bg-white/10 px-2 py-2">
                <p className="tabular-nums text-lg font-semibold text-white">
                  {stats.brokenCount}
                </p>
                <p className="text-xs text-teal-100">{t("To Fix", "Aayusin")}</p>
              </div>
            </div>

            {canIntake && (
              <Link
                href="/intake"
                className="mt-3.5 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-white px-4 py-2 text-sm font-semibold text-teal-900 shadow-2xs hover:bg-teal-50"
              >
                <ClipboardPlus className="h-4 w-4" aria-hidden="true" />
                <span>{t("Add New Patient", "Magtala ng Pasyente")}</span>
              </Link>
            )}
          </div>
        </div>
      </section>

      {/* Locked data notice */}
      {!isVaultUnlocked && hasPermission(user.role, "manage_vault") && (
        <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-amber-50 p-4 ring-1 ring-amber-200 sm:p-5">
          <p className="flex min-w-0 flex-1 items-start gap-2.5 text-sm text-amber-950 sm:text-base">
            <Lock className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
            <span>
              {t(
                "Patient names are hidden to keep them private.",
                "Nakatago po muna ang pangalan ng mga pasyente upang mapanatili ang kanilang privacy."
              )}
            </span>
          </p>
          <button
            type="button"
            onClick={openUnlockModal}
            className="min-h-11 shrink-0 rounded-xl bg-amber-600 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-700"
          >
            {t("Show names", "Ipakita ang mga pangalan")}
          </button>
        </section>
      )}

      {/* Large Centered Middle Action Cards */}
      <section aria-label={t("What do you want to do?", "Ano po ang nais ninyong gawin?")}>
        <div className="mb-4 text-center sm:mb-5">
          <h2 className="text-xl font-semibold text-stone-950 sm:text-2xl">
            {t("What do you want to do?", "Ano po ang nais ninyong gawin?")}
          </h2>
          <p className="mt-1 text-sm text-stone-600">
            {t(
              "Choose one big card below to get started.",
              "Piliin po ang isang malaking card sa ibaba upang magsimula."
            )}
          </p>
        </div>

        <div
          className={`mx-auto grid gap-4 ${
            tiles.length <= 2
              ? "max-w-3xl grid-cols-1 sm:grid-cols-2"
              : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-4"
          }`}
        >
          {tiles.map((tile) => {
            const Icon = tile.icon;
            return (
              <Link
                key={tile.href}
                href={tile.href}
                className="home-tile flex flex-col items-center justify-between gap-4 rounded-3xl bg-white p-5 text-center shadow-2xs ring-1 ring-stone-200 sm:p-6"
              >
                <div className="flex w-full flex-col items-center">
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-xs font-semibold text-stone-700">
                      {tile.stepTag}
                    </span>
                    {tile.badge && (
                      <span className="rounded-full bg-rose-600 px-2.5 py-0.5 text-xs font-semibold text-white">
                        {tile.badge}
                      </span>
                    )}
                  </div>

                  <span
                    className={`mt-4 flex h-16 w-16 items-center justify-center rounded-2xl text-white shadow-sm ${tile.tone}`}
                  >
                    <Icon className="action-icon h-8 w-8" aria-hidden="true" />
                  </span>

                  <span className="mt-4 block text-lg font-semibold text-stone-950">
                    {tile.title}
                  </span>
                  <span className="mt-1.5 block text-sm leading-relaxed text-stone-600">
                    {tile.desc}
                  </span>
                </div>

                <span className="inline-flex min-h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-stone-50 px-4 py-2 text-sm font-semibold text-teal-800 ring-1 ring-stone-200/80">
                  <span>{tile.cta}</span>
                  <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Balanced Lower 12-Column Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:gap-7">
        {/* Left: Status + Clear 3-Step Process + Manager Pool */}
        <div className="space-y-6 lg:col-span-7">
          <section aria-label={t("Where things stand", "Kalagayan ng mga rekord")}>
            <h2 className="mb-3 text-lg font-semibold text-stone-950 sm:text-xl">
              {t("Where things stand", "Kalagayan ng mga rekord")}
            </h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
              <div className="flex items-center justify-between gap-3 rounded-2xl bg-emerald-50 p-4 ring-1 ring-emerald-200 sm:block sm:p-5">
                <div className="flex min-w-0 items-center gap-3 sm:block">
                  <CheckCircle2
                    className="action-icon h-7 w-7 shrink-0 text-emerald-700"
                    aria-hidden="true"
                  />
                  <div className="min-w-0 sm:mt-3">
                    <p className="text-sm font-medium text-emerald-950 sm:hidden">
                      {t("Sent to PhilHealth", "Naipadala sa PhilHealth")}
                    </p>
                    <p className="tabular-nums hidden text-2xl font-semibold text-emerald-950 sm:block">
                      {stats.sentCount}
                    </p>
                    <p className="hidden text-sm font-medium text-emerald-900 sm:block">
                      {t("Sent to PhilHealth", "Naipadala sa PhilHealth")}
                    </p>
                  </div>
                </div>
                <div className="shrink-0 text-right sm:mt-1 sm:text-left">
                  <p className="tabular-nums text-xl font-semibold text-emerald-950 sm:hidden">
                    {stats.sentCount}
                  </p>
                  {showMoney && (
                    <p className="tabular-nums text-xs font-medium text-emerald-800 sm:text-sm">
                      ₱{stats.sentPhp.toLocaleString("en-PH")}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 rounded-2xl bg-amber-50 p-4 ring-1 ring-amber-200 sm:block sm:p-5">
                <div className="flex min-w-0 items-center gap-3 sm:block">
                  <RefreshCw
                    className="action-icon h-7 w-7 shrink-0 text-amber-700"
                    aria-hidden="true"
                  />
                  <div className="min-w-0 sm:mt-3">
                    <p className="text-sm font-medium text-amber-950 sm:hidden">
                      {t("Waiting to send", "Naghihintay maipadala")}
                    </p>
                    <p className="tabular-nums hidden text-2xl font-semibold text-amber-950 sm:block">
                      {stats.waitingCount}
                    </p>
                    <p className="hidden text-sm font-medium text-amber-900 sm:block">
                      {t("Waiting to send", "Naghihintay maipadala")}
                    </p>
                  </div>
                </div>
                <div className="shrink-0 text-right sm:mt-1 sm:text-left">
                  <p className="tabular-nums text-xl font-semibold text-amber-950 sm:hidden">
                    {stats.waitingCount}
                  </p>
                  {showMoney && (
                    <p className="tabular-nums text-xs font-medium text-amber-800 sm:text-sm">
                      ₱{stats.waitingPhp.toLocaleString("en-PH")}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 rounded-2xl bg-rose-50 p-4 ring-1 ring-rose-200 sm:block sm:p-5">
                <div className="flex min-w-0 items-center gap-3 sm:block">
                  <TriangleAlert
                    className="action-icon h-7 w-7 shrink-0 text-rose-700"
                    aria-hidden="true"
                  />
                  <div className="min-w-0 sm:mt-3">
                    <p className="text-sm font-medium text-rose-950 sm:hidden">
                      {t("Need fixing", "Kailangang ayusin")}
                    </p>
                    <p className="tabular-nums hidden text-2xl font-semibold text-rose-950 sm:block">
                      {stats.brokenCount}
                    </p>
                    <p className="hidden text-sm font-medium text-rose-900 sm:block">
                      {t("Need fixing", "Kailangang ayusin")}
                    </p>
                  </div>
                </div>
                <div className="shrink-0 text-right sm:mt-1 sm:text-left">
                  <p className="tabular-nums text-xl font-semibold text-rose-950 sm:hidden">
                    {stats.brokenCount}
                  </p>
                  {showMoney && (
                    <p className="tabular-nums text-xs font-medium text-rose-800 sm:text-sm">
                      ₱{stats.brokenPhp.toLocaleString("en-PH")}{" "}
                      {t("at risk", "maaaring mawala")}
                    </p>
                  )}
                </div>
              </div>
            </div>

            {stats.brokenCount > 0 && hasPermission(user.role, "rectify_and_sync") && (
              <Link
                href="/sync"
                className="mt-3.5 flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-rose-600 px-5 py-2.5 text-base font-semibold text-white hover:bg-rose-700"
              >
                {t("Fix them now", "Ayusin na ngayon")}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            )}
          </section>

          {/* Simple 3-Step Workflow Explainer */}
          <section className="rounded-2xl border border-stone-200 bg-white p-5">
            <h2 className="text-base font-semibold text-stone-950 sm:text-lg">
              {t("Simple 3-Step Process", "Simpleng 3-Hakbang na Proseso")}
            </h2>
            <ol className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <li className="rounded-xl bg-stone-50 p-3.5">
                <span className="font-mono text-xs font-bold text-teal-800">
                  01 · {t("RECORD", "ITALA")}
                </span>
                <p className="mt-1 text-sm font-semibold text-stone-900">
                  {t("Log patient check-up", "Itala ang check-up")}
                </p>
                <p className="mt-0.5 text-xs text-stone-600">
                  {t(
                    "Save personal info, vitals, and medicines offline.",
                    "Ilagay po ang mga detalye at gamot kahit walang internet."
                  )}
                </p>
              </li>
              <li className="rounded-xl bg-stone-50 p-3.5">
                <span className="font-mono text-xs font-bold text-teal-800">
                  02 · {t("CHECK", "SURIIN")}
                </span>
                <p className="mt-1 text-sm font-semibold text-stone-900">
                  {t("Fix any flagged errors", "Ayusin ang may kulang")}
                </p>
                <p className="mt-0.5 text-xs text-stone-600">
                  {t(
                    "One-tap Auto-rectify fixes PIN and BP errors automatically.",
                    "Isang pindot upang maitama ang numero ng PhilHealth at kulang na sukat."
                  )}
                </p>
              </li>
              <li className="rounded-xl bg-stone-50 p-3.5">
                <span className="font-mono text-xs font-bold text-teal-800">
                  03 · {t("SEND", "IPADALA")}
                </span>
                <p className="mt-1 text-sm font-semibold text-stone-900">
                  {t("Transmit when online", "Ipadala kapag online")}
                </p>
                <p className="mt-0.5 text-xs text-stone-600">
                  {t(
                    "Unlock ₱1,700 yearly PhilHealth care per resident.",
                    "Upang makuha ang ₱1,700 taunang benepisyo bawat mamamayan."
                  )}
                </p>
              </li>
            </ol>
          </section>

          {showMoney && (
            <>
              <section
                aria-label={t("LGU capitation summary", "Buod ng pondo ng RHU")}
                className="hidden rounded-2xl border border-stone-200 bg-white p-5 lg:block"
              >
                <h2 className="mb-3.5 text-base font-semibold text-stone-950">
                  {t("RHU Meycauayan capitation pool", "Badyet at pondo ng RHU")}
                </h2>
                {renderManagerNumbersGrid()}
              </section>

              <details className="rounded-2xl border border-stone-200 bg-white p-4 sm:p-5 lg:hidden">
                <summary className="cursor-pointer text-base font-semibold text-stone-950">
                  {t(
                    "More numbers for managers",
                    "Karagdagang detalye para sa pamunuan"
                  )}
                </summary>
                <div className="mt-4">{renderManagerNumbersGrid()}</div>
              </details>
            </>
          )}
        </div>

        {/* Right: Latest Records Feed */}
        <aside
          aria-label={t("Latest records", "Mga pinakabagong rekord")}
          className="lg:col-span-5"
        >
          <div className="rounded-2xl border border-stone-200 bg-white p-4 sm:p-5 lg:sticky lg:top-20">
            <div className="mb-3.5 flex items-center justify-between gap-2">
              <h2 className="text-lg font-semibold text-stone-950">
                {t("Latest records", "Mga pinakabagong rekord")}
              </h2>
              {canViewClaims && (
                <Link
                  href="/claims"
                  className="text-xs font-semibold text-teal-700 hover:text-teal-800"
                >
                  {t("See all →", "Lahat →")}
                </Link>
              )}
            </div>

            {!isReady ? (
              <p className="text-sm text-stone-500">
                {t("Loading...", "Naglo-load...")}
              </p>
            ) : stats.recent.length === 0 ? (
              <p className="rounded-xl bg-stone-50 p-4 text-sm text-stone-600">
                {t("No records yet.", "Wala pang rekord.")}
              </p>
            ) : (
              <ul className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-1">
                {stats.recent.map((rec) => {
                  const phi = decryptedMap[rec.id];
                  const name =
                    isVaultUnlocked && phi
                      ? phi.patientFullName
                      : t("Private patient", "Pribadong pasyente");
                  const date = new Date(rec.encounterDate).toLocaleDateString(
                    "en-PH",
                    { month: "short", day: "numeric" }
                  );
                  return (
                    <li
                      key={rec.id}
                      className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl bg-stone-50/70 p-3.5 ring-1 ring-stone-200/80"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-stone-950">
                          {name}
                        </p>
                        <p className="mt-0.5 truncate text-xs text-stone-500">
                          {date} · Brgy. {rec.barangay} · ₱
                          {rec.capitationAmountPhp.toLocaleString("en-PH")}
                        </p>
                      </div>
                      <ClaimStatusBadge status={rec.status} />
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
