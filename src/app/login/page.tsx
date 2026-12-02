"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Activity,
  Building2,
  CheckCircle2,
  ClipboardList,
  Eye,
  EyeOff,
  HeartPulse,
  HelpCircle,
  ShieldCheck,
  Stethoscope,
  WifiOff,
} from "lucide-react";
import { TutorialBubble } from "@/components/TutorialBubble";
import { useKonsulta } from "@/context/KonsultaContext";
import {
  ROLE_META,
  type UserRole,
  isDemoModeEnabled,
  requestPasswordReset,
} from "@/lib/auth";

const ROLE_CARDS: ReadonlyArray<{
  role: UserRole;
  icon: React.ComponentType<React.SVGProps<SVGSVGElement>>;
  tone: string;
}> = [
  { role: "PATIENT", icon: HeartPulse, tone: "bg-rose-500" },
  { role: "BHW", icon: Stethoscope, tone: "bg-emerald-600" },
  { role: "ENCODER", icon: ClipboardList, tone: "bg-amber-500" },
  { role: "MHO_ADMIN", icon: Building2, tone: "bg-sky-600" },
];

export default function LoginPage() {
  const router = useRouter();
  const {
    language,
    setLanguage,
    isDyslexiaMode,
    toggleDyslexiaMode,
    openTutorial,
    login,
    loginAsDemoRole,
  } = useKonsulta();

  const fil = language === "fil";
  const t = (en: string, tl: string) => (fil ? tl : en);
  const demoEnabled = isDemoModeEnabled();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [resetNotice, setResetNotice] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [isResetting, setIsResetting] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [loadingRole, setLoadingRole] = useState<UserRole | null>(null);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMessage(null);
    setResetNotice(null);
    setIsSubmitting(true);
    try {
      const res = await login(email, password);
      if (!res.ok || !res.session) {
        setErrorMessage(
          res.error ??
            t("Wrong email or password.", "Mali po ang inyong email o password.")
        );
        return;
      }
      router.push(ROLE_META[res.session.role].homeRoute);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRole = async (role: UserRole) => {
    setLoadingRole(role);
    try {
      const session = await loginAsDemoRole(role);
      router.push(ROLE_META[session.role].homeRoute);
    } finally {
      setLoadingRole(null);
    }
  };

  const handleForgotPassword = async () => {
    setErrorMessage(null);
    setResetNotice(null);
    setIsResetting(true);
    try {
      const res = await requestPasswordReset(email);
      setResetNotice(res);
    } finally {
      setIsResetting(false);
    }
  };

  const renderEmailForm = () => (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label
          htmlFor="login-email"
          className="mb-1.5 block text-sm font-medium text-stone-800"
        >
          Email
        </label>
        <input
          id="login-email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="name@email.com"
          className="tap-target w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-base text-stone-950 focus:border-teal-700 focus:outline-none"
        />
      </div>

      <div>
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <label
            htmlFor="login-password"
            className="block text-sm font-medium text-stone-800"
          >
            Password
          </label>
          <button
            type="button"
            disabled={isResetting}
            onClick={() => void handleForgotPassword()}
            className="min-h-8 text-xs font-semibold text-teal-700 hover:text-teal-800 disabled:opacity-60"
          >
            {isResetting
              ? t("Sending...", "Ipinapadala...")
              : t("Forgot password?", "Nakalimutan po ang password?")}
          </button>
        </div>
        <div className="relative flex items-center">
          <input
            id="login-password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="tap-target w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 pr-12 text-base text-stone-950 focus:border-teal-700 focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setShowPassword((v) => !v)}
            aria-pressed={showPassword}
            aria-label={
              showPassword
                ? t("Hide password", "Itago ang password")
                : t("Show password", "Ipakita ang password")
            }
            className="absolute right-1.5 inline-flex h-10 w-10 items-center justify-center rounded-lg text-stone-600 hover:bg-stone-100"
          >
            {showPassword ? (
              <EyeOff className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Eye className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {resetNotice && (
        <p
          role="status"
          className={`rounded-xl px-3.5 py-2.5 text-sm font-medium ring-1 ${
            resetNotice.ok
              ? "bg-emerald-50 text-emerald-900 ring-emerald-200"
              : "bg-amber-50 text-amber-900 ring-amber-200"
          }`}
        >
          {resetNotice.message}
        </p>
      )}

      {errorMessage && (
        <p
          role="alert"
          className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-800 ring-1 ring-rose-200"
        >
          {errorMessage}
        </p>
      )}

      <button
        type="submit"
        disabled={isSubmitting}
        className="min-h-12 w-full rounded-xl bg-teal-700 px-5 py-2.5 text-base font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
      >
        {isSubmitting
          ? t("Please wait...", "Maghintay lamang po...")
          : t("Sign in", "Mag-sign in")}
      </button>
    </form>
  );

  return (
    <div className="min-h-dvh bg-[#faf7f2] lg:grid lg:grid-cols-12">
      {/* Desktop / Laptop Brand & Rural Promise Panel */}
      <aside className="hidden bg-gradient-to-br from-teal-800 via-teal-700 to-emerald-600 p-10 text-white lg:col-span-5 lg:flex lg:flex-col lg:justify-between pc:p-14">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/15 text-white ring-1 ring-white/25">
            <Activity className="h-6 w-6" aria-hidden="true" />
          </span>
          <div>
            <p className="text-lg font-semibold tracking-tight">KonsultaSync</p>
            <p className="text-xs text-teal-100">
              RHU Meycauayan · Facility H03004128
            </p>
          </div>
        </div>

        <div className="my-10 space-y-6">
          <div className="space-y-3">
            <span className="inline-block rounded-full bg-white/15 px-3 py-1 text-xs font-medium text-teal-50 ring-1 ring-white/20">
              PhilHealth Konsulta / YAKAP
            </span>
            <h2 className="hero-title font-semibold tracking-tight text-white">
              {t(
                "Health care records that work even with no internet.",
                "Serbisyong pangkalusugan kahit walang internet."
              )}
            </h2>
            <p className="max-w-md text-sm leading-relaxed text-teal-50/90 pc:text-base">
              {t(
                "Built for Barangay Health Workers, Rural Health Units, and citizens in Meycauayan, Bulacan.",
                "Ginawa para sa mga Barangay Health Worker, Health Center, at mamamayan."
              )}
            </p>
          </div>

          <ul className="space-y-3 text-sm text-teal-50">
            <li className="flex items-start gap-3 rounded-2xl bg-white/10 p-3.5 ring-1 ring-white/15">
              <WifiOff className="mt-0.5 h-5 w-5 shrink-0 text-teal-200" aria-hidden="true" />
              <span>
                {t(
                  "Save check-ups offline at the Barangay station and sync automatically at the RHU.",
                  "Magtala kahit walang signal sa barangay at ipadala pagdating sa RHU."
                )}
              </span>
            </li>
            <li className="flex items-start gap-3 rounded-2xl bg-white/10 p-3.5 ring-1 ring-white/15">
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-teal-200" aria-hidden="true" />
              <span>
                {t(
                  "Protected by client-side AES-256-GCM encryption under the Data Privacy Act (RA 10173).",
                  "Naka-encrypt at protektado ang impormasyon ng pasyente ayon sa Data Privacy Act (RA 10173)."
                )}
              </span>
            </li>
            <li className="flex items-start gap-3 rounded-2xl bg-white/10 p-3.5 ring-1 ring-white/15">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-teal-200" aria-hidden="true" />
              <span>
                {t(
                  "Unlocks ₱1,700 annual free check-ups, lab tests, and medicines per citizen.",
                  "₱1,700 libreng taunang check-up, lab test, at gamot bawat mamamayan."
                )}
              </span>
            </li>
          </ul>
        </div>

        <p className="text-xs text-teal-100/80">
          {t(
            "RHU Meycauayan Pilot · 15,000 Citizens · Zero Upfront LGU Cost",
            "RHU Meycauayan Pilot · 15,000 Mamamayan · Walang Paunang Gastos"
          )}
        </p>
      </aside>

      {/* Main Form & Role Selection */}
      <main className="min-h-dvh bg-gradient-to-b from-teal-50/70 via-[#faf7f2] to-[#faf7f2] px-4 py-5 sm:px-6 sm:py-8 lg:col-span-7 lg:flex lg:flex-col lg:justify-center lg:bg-none lg:bg-[#faf7f2] lg:px-10 pc:px-16">
        <div className="mx-auto w-full max-w-md space-y-5 sm:max-w-2xl sm:space-y-7 lg:max-w-xl pc:max-w-2xl">
          {/* Header + Easy-Read, Guide & Language Controls */}
          <header className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2.5 lg:hidden">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-700 text-white shadow-2xs sm:h-11 sm:w-11 sm:rounded-2xl">
                <Activity className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-base font-semibold text-stone-950 sm:text-lg">
                  KonsultaSync
                </p>
                <p className="truncate text-xs text-stone-600">
                  RHU Meycauayan
                </p>
              </div>
            </div>

            <p className="hidden text-xs font-medium text-stone-500 lg:block">
              RHU Meycauayan · Offline-First Health Portal
            </p>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={openTutorial}
                aria-label={t("Open quick guide", "Buksan ang gabay")}
                className="inline-flex h-10 items-center gap-1 rounded-xl border border-stone-200 bg-white px-2.5 text-xs font-semibold text-stone-700 hover:bg-stone-50"
              >
                <HelpCircle className="h-4 w-4 text-teal-700" aria-hidden="true" />
                <span className="hidden sm:inline">{t("Guide", "Gabay")}</span>
              </button>

              <button
                type="button"
                aria-pressed={isDyslexiaMode}
                onClick={toggleDyslexiaMode}
                aria-label={t("Toggle Easy-Read Dyslexia Mode", "Easy-Read Mode")}
                className={`inline-flex h-10 items-center gap-1 rounded-xl border px-2.5 text-xs font-semibold transition-colors ${
                  isDyslexiaMode
                    ? "border-teal-700 bg-teal-700 text-white"
                    : "border-stone-200 bg-white text-stone-700 hover:bg-stone-50"
                }`}
              >
                <span>Aa</span>
                <span className="hidden sm:inline">
                  {fil ? "Easy-Read" : "Dyslexia"}
                </span>
              </button>

              <div
                role="group"
                aria-label="Language"
                className="flex shrink-0 rounded-xl bg-white p-1 ring-1 ring-stone-200"
              >
                <button
                  type="button"
                  aria-pressed={!fil}
                  onClick={() => setLanguage("en")}
                  className={`min-h-8 rounded-lg px-2 text-xs font-semibold transition-colors sm:px-3 ${
                    !fil ? "bg-teal-700 text-white" : "text-stone-700 hover:bg-stone-50"
                  }`}
                >
                  EN
                </button>
                <button
                  type="button"
                  aria-pressed={fil}
                  onClick={() => setLanguage("fil")}
                  className={`min-h-8 rounded-lg px-2 text-xs font-semibold transition-colors sm:px-3 ${
                    fil ? "bg-teal-700 text-white" : "text-stone-700 hover:bg-stone-50"
                  }`}
                >
                  FIL
                </button>
              </div>
            </div>
          </header>

          {/* Compact Teal Welcome Strip on Tablet to Fill Space Harmoniously */}
          <div className="hidden rounded-2xl bg-gradient-to-r from-teal-700 to-emerald-600 p-4 text-white sm:flex sm:items-center sm:justify-between sm:gap-4 lg:hidden">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-teal-100">
                PhilHealth Konsulta / YAKAP
              </p>
              <p className="mt-0.5 text-sm font-medium">
                {t(
                  "Offline-ready clinic & citizen records · ₱1,700 annual free care",
                  "Gumagana kahit walang internet · ₱1,700 libreng benepisyo"
                )}
              </p>
            </div>
            <ShieldCheck className="h-7 w-7 shrink-0 text-teal-100" aria-hidden="true" />
          </div>

          {demoEnabled ? (
            <>
              <section className="space-y-1.5 text-center sm:text-left">
                <h1 className="hero-title font-semibold tracking-tight text-stone-950">
                  {t("Who are you?", "Piliin po ang inyong tungkulin")}
                </h1>
                <p className="text-base text-stone-600 sm:text-lg">
                  {t(
                    "Tap one large card to continue.",
                    "Pindutin po ang isang malaking card sa ibaba upang magpatuloy."
                  )}
                </p>
              </section>

              <section className="space-y-3" aria-label={t("Choose your role", "Piliin ang inyong tungkulin")}>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-3.5">
                  {ROLE_CARDS.map(({ role, icon: Icon, tone }) => {
                    const meta = ROLE_META[role];
                    return (
                      <button
                        key={role}
                        type="button"
                        disabled={loadingRole !== null}
                        onClick={() => {
                          void handleRole(role);
                        }}
                        className="home-tile flex min-h-24 w-full items-center gap-4 rounded-2xl bg-white p-4 text-left shadow-2xs ring-1 ring-stone-200 disabled:opacity-60 sm:min-h-28"
                      >
                        <span
                          className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl text-white ${tone}`}
                        >
                          <Icon className="action-icon h-7 w-7" aria-hidden="true" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-base font-semibold text-stone-950 sm:text-lg">
                            {loadingRole === role
                              ? t("Opening...", "Binubuksan...")
                              : fil
                                ? meta.labelFil
                                : meta.label}
                          </span>
                          <span className="mt-0.5 block text-xs leading-snug text-stone-600 sm:text-sm">
                            {fil ? meta.shortDescFil : meta.shortDesc}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>
                <p className="px-1 text-center text-xs text-stone-500 sm:text-left sm:text-sm">
                  {t(
                    "Demo mode: tapping a card opens a sample account immediately.",
                    "Demo mode: pindutin lamang po ang isang card upang agad mabuksan ang sample account."
                  )}
                </p>
              </section>

              <details className="rounded-2xl bg-white p-4 ring-1 ring-stone-200 sm:p-5">
                <summary className="cursor-pointer text-base font-semibold text-stone-950">
                  {t("I already have an account", "May account na po ako")}
                </summary>
                <div className="mt-4">{renderEmailForm()}</div>
              </details>
            </>
          ) : (
            <>
              <section className="space-y-1.5">
                <h1 className="hero-title font-semibold tracking-tight text-stone-950">
                  {t("Sign in", "Mag-sign in")}
                </h1>
                <p className="text-base text-stone-600 sm:text-lg">
                  {t(
                    "Enter your clinic or citizen account.",
                    "Ilagay po ang inyong email at password."
                  )}
                </p>
              </section>

              <section className="rounded-2xl bg-white p-5 ring-1 ring-stone-200 sm:p-6">
                {renderEmailForm()}
              </section>
            </>
          )}

          <p className="text-center text-base text-stone-700">
            {t("New here?", "Wala pa po bang account?")}{" "}
            <Link
              href="/signup"
              className="font-semibold text-teal-700 underline underline-offset-4 hover:text-teal-800"
            >
              {t("Make an account", "Gumawa ng account")}
            </Link>
          </p>
        </div>

        <TutorialBubble route="/login" />
      </main>
    </div>
  );
}
