"use client";

import React, { useEffect, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLiveQuery } from "dexie-react-hooks";
import {
  ArrowRight,
  CheckCircle2,
  ClipboardPlus,
  FileText,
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
  title: string;
  desc: string;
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
    return {
      total: rows.length,
      sentCount: sent.length,
      waitingCount: waiting.length,
      brokenCount: broken.length,
      sentPhp: sum(sent),
      waitingPhp: sum(waiting),
      brokenPhp: sum(broken),
      preventedCount: rows.filter(
        (r) => r.status === "VALIDATION_ERROR" || r.wasRectified
      ).length,
      recent: rows.slice(0, 5),
    };
  }, [encounters]);

  if (!user || user.role === "PATIENT") {
    return null;
  }

  const firstName = user.fullName.split(" ")[0]?.replace(/[,.]/g, "") ?? "";
  const showMoney = hasPermission(user.role, "view_lgu_dashboard");
  const canViewClaims = hasPermission(user.role, "view_all_claims");
  const needsAttention = stats.brokenCount + stats.waitingCount;

  const tiles: Tile[] = [];
  if (hasPermission(user.role, "intake_patient")) {
    tiles.push({
      href: "/intake",
      title: t("Add a new patient", "Magtala ng bagong pasyente"),
      desc: t(
        "Write down a check-up. Works even without internet.",
        "Isulat ang check-up. Gumagana kahit walang internet."
      ),
      icon: ClipboardPlus,
      tone: "bg-emerald-600",
    });
  }
  if (hasPermission(user.role, "rectify_and_sync")) {
    tiles.push({
      href: "/sync",
      title: t("Fix mistakes & send", "Ayusin at ipadala"),
      desc: t(
        "Check records, fix errors, and send them to PhilHealth.",
        "Suriin ang mga rekord, ayusin ang mali, at ipadala sa PhilHealth."
      ),
      icon: RefreshCw,
      tone: "bg-amber-500",
      badge:
        needsAttention > 0
          ? t(`${needsAttention} to do`, `${needsAttention} gagawin`)
          : undefined,
    });
  }
  if (canViewClaims) {
    tiles.push({
      href: "/claims",
      title: t("All records", "Lahat ng rekord"),
      desc: t(
        "See every patient record in one list.",
        "Tingnan ang lahat ng rekord ng pasyente."
      ),
      icon: FileText,
      tone: "bg-sky-600",
    });
  }
  if (hasPermission(user.role, "view_audit")) {
    tiles.push({
      href: "/audit",
      title: t("Safety log", "Tala ng seguridad"),
      desc: t(
        "See who did what and that data stays private.",
        "Tingnan kung sino ang gumawa ng ano at kung ligtas ang data."
      ),
      icon: ShieldCheck,
      tone: "bg-violet-600",
    });
  }

  const renderManagerNumbersGrid = () => (
    <dl className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2 pc:grid-cols-4">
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
          {t("KonsultaSync fee earned", "Kinita ng KonsultaSync")}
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
          {t("Mistakes caught early", "Mga mali na nahuli")}
        </dt>
        <dd className="tabular-nums mt-1 text-lg font-semibold text-stone-950">
          {stats.preventedCount}
        </dd>
      </div>
    </dl>
  );

  return (
    <div className="space-y-6 lg:grid lg:grid-cols-12 lg:gap-7 lg:space-y-0 pc:gap-8">
      {/* Main Left / Top Workspace Column */}
      <div className="space-y-6 lg:col-span-8">
        {/* Friendly greeting banner */}
        <section className="rounded-3xl bg-gradient-to-br from-teal-700 via-teal-600 to-emerald-500 p-5 text-white shadow-sm sm:p-7 pc:p-8">
          <p className="text-sm font-medium text-teal-50 sm:text-base">
            {t("Hello", "Magandang araw")}, {firstName}!
          </p>
          <h1 className="hero-title mt-1 font-semibold tracking-tight">
            {needsAttention > 0
              ? t(
                  `You have ${needsAttention} thing${needsAttention === 1 ? "" : "s"} to do today`,
                  `May ${needsAttention} kang gagawin ngayon`
                )
              : t("Everything is done. Great job!", "Tapos na lahat. Magaling!")}
          </h1>
          <p className="mt-2 text-sm text-teal-50/95 sm:text-base">
            {fil ? ROLE_META[user.role].labelFil : ROLE_META[user.role].label} ·{" "}
            {t("Barangay", "Barangay")} {user.barangay}
          </p>
        </section>

        {/* Locked data notice */}
        {!isVaultUnlocked && hasPermission(user.role, "manage_vault") && (
          <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-amber-50 p-4 ring-1 ring-amber-200 sm:p-5">
            <p className="flex min-w-0 flex-1 items-start gap-2.5 text-sm text-amber-950 sm:text-base">
              <Lock className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
              <span>
                {t(
                  "Patient names are hidden to keep them private.",
                  "Nakatago ang mga pangalan ng pasyente para sa privacy."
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

        {/* Action tiles: 1-col on Phone -> 2x2 Grid on Tablet / Laptop / PC */}
        <section aria-label={t("What do you want to do?", "Ano ang gagawin mo?")}>
          <h2 className="mb-3 text-lg font-semibold text-stone-950 sm:mb-4 sm:text-xl">
            {t("What do you want to do?", "Ano ang gagawin mo?")}
          </h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4">
            {tiles.map((tile) => {
              const Icon = tile.icon;
              return (
                <Link
                  key={tile.href}
                  href={tile.href}
                  className="home-tile flex min-h-24 items-center gap-3.5 rounded-2xl bg-white p-4 shadow-2xs ring-1 ring-stone-200 sm:min-h-28 sm:p-5"
                >
                  <span
                    className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-white sm:h-14 sm:w-14 ${tile.tone}`}
                  >
                    <Icon className="h-6 w-6 sm:h-7 sm:w-7" aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="text-base font-semibold text-stone-950 sm:text-lg">
                        {tile.title}
                      </span>
                      {tile.badge && (
                        <span className="rounded-full bg-rose-600 px-2 py-0.5 text-xs font-semibold text-white">
                          {tile.badge}
                        </span>
                      )}
                    </span>
                    <span className="mt-0.5 block text-sm text-stone-600">
                      {tile.desc}
                    </span>
                  </span>
                  <ArrowRight
                    className="h-5 w-5 shrink-0 text-stone-400"
                    aria-hidden="true"
                  />
                </Link>
              );
            })}
          </div>
        </section>

        {/* Status overview: horizontal cards on Phone, 3-col on Tablet / Laptop / PC */}
        <section aria-label={t("Where things stand", "Kalagayan ng mga rekord")}>
          <h2 className="mb-3 text-lg font-semibold text-stone-950 sm:mb-4 sm:text-xl">
            {t("Where things stand", "Kalagayan ng mga rekord")}
          </h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
            <div className="flex items-center justify-between gap-3 rounded-2xl bg-emerald-50 p-4 ring-1 ring-emerald-200 sm:block sm:p-5">
              <div className="flex min-w-0 items-center gap-3 sm:block">
                <CheckCircle2
                  className="h-6 w-6 shrink-0 text-emerald-700 sm:h-7 sm:w-7"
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
                  className="h-6 w-6 shrink-0 text-amber-700 sm:h-7 sm:w-7"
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
                  className="h-6 w-6 shrink-0 text-rose-700 sm:h-7 sm:w-7"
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
                    {t("at risk", "nanganganib")}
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

        {/* PC (>= 1440px): Always-visible LGU Executive Metrics */}
        {showMoney && (
          <section
            aria-label={t("LGU capitation summary", "Buod ng pondo ng RHU")}
            className="hidden rounded-2xl border border-stone-200 bg-white p-6 pc:block"
          >
            <h2 className="mb-4 text-lg font-semibold text-stone-950">
              {t("RHU Meycauayan capitation pool", "Badyet at kita ng RHU")}
            </h2>
            {renderManagerNumbersGrid()}
          </section>
        )}

        {/* Phone / Tablet / Laptop (< 1440px): Tucked behind <details> for calm screens */}
        {showMoney && (
          <details className="rounded-2xl border border-stone-200 bg-white p-4 sm:p-5 pc:hidden">
            <summary className="cursor-pointer text-base font-semibold text-stone-950">
              {t(
                "More numbers for managers",
                "Karagdagang numero para sa mga namamahala"
              )}
            </summary>
            <div className="mt-4">{renderManagerNumbersGrid()}</div>
          </details>
        )}
      </div>

      {/* Right Column on Laptop / PC: Recent Records Feed (2-col on Tablet, stacked on Phone) */}
      <aside
        aria-label={t("Latest records", "Mga pinakabagong rekord")}
        className="lg:col-span-4"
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
                        {date} · Brgy. {rec.barangay}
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
  );
}
