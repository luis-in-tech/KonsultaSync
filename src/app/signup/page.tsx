"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Activity,
  ArrowLeft,
  Building2,
  ClipboardList,
  Eye,
  EyeOff,
  HeartPulse,
  HelpCircle,
  ShieldCheck,
  Stethoscope,
} from "lucide-react";
import { PhilippineLocationFields } from "@/components/PhilippineLocationFields";
import { TutorialBubble } from "@/components/TutorialBubble";
import { useKonsulta } from "@/context/KonsultaContext";
import { ROLE_META, type UserRole } from "@/lib/auth";
import {
  DEFAULT_PH_ADDRESS,
  type PhilippineAddressValue,
} from "@/lib/ph-locations";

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

export default function SignupPage() {
  const router = useRouter();
  const {
    language,
    setLanguage,
    isDyslexiaMode,
    toggleDyslexiaMode,
    openTutorial,
    signup,
  } = useKonsulta();

  const fil = language === "fil";
  const t = (en: string, tl: string) => (fil ? tl : en);

  const [step, setStep] = useState<1 | 2>(1);
  const [role, setRole] = useState<UserRole>("PATIENT");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [address, setAddress] = useState<PhilippineAddressValue>(
    DEFAULT_PH_ADDRESS
  );
  const [philhealthPin, setPhilhealthPin] = useState("");
  const [birthdate, setBirthdate] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMessage(null);
    setIsSubmitting(true);
    try {
      const res = await signup({
        fullName,
        email,
        password,
        role,
        region: address.region,
        city: address.city,
        barangay: address.barangay,
        streetAddress: address.streetAddress,
        philhealthPin: role === "PATIENT" ? philhealthPin : undefined,
      });
      if (!res.ok || !res.session) {
        setErrorMessage(
          res.error ??
            t(
              "Could not make the account.",
              "Hindi po nagawa ang account. Pakisubukan muli."
            )
        );
        return;
      }
      router.push(ROLE_META[res.session.role].homeRoute);
    } finally {
      setIsSubmitting(false);
    }
  };

  const inputClass =
    "tap-target w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-base text-stone-950 focus:border-teal-700 focus:outline-none";
  const labelClass = "mb-1.5 block text-sm font-medium text-stone-800";

  return (
    <div className="min-h-dvh bg-[#faf7f2] lg:grid lg:grid-cols-12">
      {/* Desktop / Laptop Left Welcome Panel */}
      <aside className="hidden bg-gradient-to-br from-teal-800 via-teal-700 to-emerald-600 p-10 text-white lg:col-span-5 lg:flex lg:flex-col lg:justify-between pc:p-14">
        <Link href="/login" className="flex items-center gap-3 rounded-xl">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/15 text-white ring-1 ring-white/25">
            <Activity className="h-6 w-6" aria-hidden="true" />
          </span>
          <div>
            <p className="text-lg font-semibold tracking-tight">KonsultaSync</p>
            <p className="text-xs text-teal-100">RHU Meycauayan</p>
          </div>
        </Link>

        <div className="my-10 space-y-5">
          <h2 className="hero-title font-semibold tracking-tight text-white">
            {t(
              "Join your barangay health network in two quick steps.",
              "Magparehistro sa inyong health center sa dalawang simpleng hakbang."
            )}
          </h2>
          <p className="max-w-md text-sm leading-relaxed text-teal-50/90 pc:text-base">
            {t(
              "Whether you are checking your free Konsulta benefits or recording check-ups for your community, your data works offline and stays private.",
              "Mamamayan man po o kawani ng barangay, gumagana ito kahit walang internet at nananatiling ligtas at pribado ang inyong impormasyon."
            )}
          </p>
          <div className="flex items-start gap-3 rounded-2xl bg-white/10 p-4 text-sm text-teal-50 ring-1 ring-white/15">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-teal-200" aria-hidden="true" />
            <span>
              {t(
                "Zero personal details are ever stored unencrypted outside your facility.",
                "Lahat ng pribadong impormasyon ay naka-encrypt at protektado ayon sa Data Privacy Act (RA 10173)."
              )}
            </span>
          </div>
        </div>

        <p className="text-xs text-teal-100/80">
          RHU Meycauayan · Facility H03004128
        </p>
      </aside>

      {/* Main Signup Flow */}
      <main className="min-h-dvh bg-gradient-to-b from-teal-50/70 via-[#faf7f2] to-[#faf7f2] px-4 py-5 sm:px-6 sm:py-10 lg:col-span-7 lg:flex lg:flex-col lg:justify-center lg:bg-none lg:bg-[#faf7f2] lg:px-10 pc:px-16">
        <div className="mx-auto w-full max-w-md space-y-6 sm:max-w-2xl sm:space-y-8 lg:max-w-xl pc:max-w-2xl">
          <header className="flex flex-wrap items-center justify-between gap-2">
            <Link
              href="/login"
              className="flex min-w-0 items-center gap-2.5 rounded-xl lg:hidden"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-700 text-white shadow-2xs sm:h-11 sm:w-11 sm:rounded-2xl">
                <Activity className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="min-w-0">
                <span className="block truncate text-base font-semibold text-stone-950 sm:text-lg">
                  KonsultaSync
                </span>
                <span className="block truncate text-xs text-stone-600">
                  {t("Make an account", "Gumawa ng account")}
                </span>
              </span>
            </Link>

            <p className="hidden text-xs font-medium text-stone-500 lg:block">
              {t("Create your KonsultaSync account", "Gumawa ng KonsultaSync account")}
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

          <p className="text-sm font-semibold text-teal-800">
            {t("Step", "Hakbang")} {step} {t("of", "ng")} 2
          </p>

          {step === 1 && (
            <section className="space-y-4">
              <h1 className="hero-title font-semibold tracking-tight text-stone-950">
                {t("Who are you?", "Piliin po ang inyong tungkulin")}
              </h1>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-3.5">
                {ROLE_CARDS.map(({ role: itemRole, icon: Icon, tone }) => {
                  const meta = ROLE_META[itemRole];
                  return (
                    <button
                      key={itemRole}
                      type="button"
                      onClick={() => {
                        setRole(itemRole);
                        setStep(2);
                      }}
                      className="home-tile flex min-h-24 w-full items-center gap-3.5 rounded-2xl bg-white p-4 text-left shadow-2xs ring-1 ring-stone-200 sm:min-h-28"
                    >
                      <span
                        className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl text-white ${tone}`}
                      >
                        <Icon className="h-7 w-7 action-icon" aria-hidden="true" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-base font-semibold text-stone-950 sm:text-lg">
                          {fil ? meta.labelFil : meta.label}
                        </span>
                        <span className="mt-0.5 block text-xs leading-snug text-stone-600 sm:text-sm">
                          {fil ? meta.shortDescFil : meta.shortDesc}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {step === 2 && (
            <section className="space-y-4">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold text-teal-800 hover:text-teal-900"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                {t("Back", "Bumalik")}
              </button>

              <h1 className="hero-title font-semibold tracking-tight text-stone-950">
                {t("Tell us about you", "Ilagay po ang inyong mga detalye")}
              </h1>

              <form
                onSubmit={handleSubmit}
                className="space-y-4 rounded-2xl bg-white p-5 ring-1 ring-stone-200 sm:p-6"
              >
                <div>
                  <label htmlFor="signup-name" className={labelClass}>
                    {t("Your full name", "Buong pangalan")}
                  </label>
                  <input
                    id="signup-name"
                    type="text"
                    autoComplete="name"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Maria Clara Santos"
                    className={inputClass}
                  />
                </div>

                <PhilippineLocationFields
                  idPrefix="signup"
                  value={address}
                  onChange={setAddress}
                  language={language}
                />

                {role === "PATIENT" && (
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="signup-pin" className={labelClass}>
                        {t(
                          "PhilHealth number (if you have one)",
                          "PhilHealth number (kung mayroon)"
                        )}
                      </label>
                      <input
                        id="signup-pin"
                        type="text"
                        inputMode="numeric"
                        autoCorrect="off"
                        autoCapitalize="none"
                        spellCheck={false}
                        value={philhealthPin}
                        onChange={(e) => setPhilhealthPin(e.target.value)}
                        placeholder="12 digits"
                        className={`${inputClass} font-mono`}
                      />
                    </div>
                    <div>
                      <label htmlFor="signup-bday" className={labelClass}>
                        {t("Birthday (optional)", "Kaarawan (opsyonal)")}
                      </label>
                      <input
                        id="signup-bday"
                        type="date"
                        autoComplete="bday"
                        min="1900-01-01"
                        max={new Date().toISOString().slice(0, 10)}
                        value={birthdate}
                        onChange={(e) => setBirthdate(e.target.value)}
                        className={inputClass}
                      />
                    </div>
                  </div>
                )}

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="signup-email" className={labelClass}>
                      Email
                    </label>
                    <input
                      id="signup-email"
                      type="email"
                      autoComplete="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@email.com"
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label htmlFor="signup-password" className={labelClass}>
                      {t("Password (6+ characters)", "Password (6+ titik)")}
                    </label>
                    <div className="relative flex items-center">
                      <input
                        id="signup-password"
                        type={showPassword ? "text" : "password"}
                        autoComplete="new-password"
                        minLength={6}
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className={`${inputClass} pr-12`}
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
                </div>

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
                    : t("Finish", "Gumawa ng Account")}
                </button>
              </form>
            </section>
          )}

          <p className="text-center text-base text-stone-700">
            {t("Already have an account?", "May account na po ba kayo?")}{" "}
            <Link
              href="/login"
              className="font-semibold text-teal-700 underline underline-offset-4 hover:text-teal-800"
            >
              {t("Sign in", "Mag-sign in")}
            </Link>
          </p>
        </div>
      </main>
      <TutorialBubble route="/signup" />
    </div>
  );
}
