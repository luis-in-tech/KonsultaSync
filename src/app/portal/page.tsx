"use client";

import React, { useMemo } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import {
  CheckCircle2,
  ClipboardCheck,
  FlaskConical,
  HeartPulse,
  MapPin,
  Pill,
} from "lucide-react";
import { useKonsulta } from "@/context/KonsultaContext";
import { DEMO_VAULT_PASSPHRASE } from "@/lib/crypto";
import { getDb } from "@/lib/db";
import { UI_COPY } from "@/lib/i18n";
import {
  ANNUAL_CAPITATION_PHP,
  KONSULTA_LABS,
  KONSULTA_MEDICINES,
  computeAgeFromBirthdate,
  formatPin,
  lookupIcd10Description,
  normalizePin,
} from "@/lib/philhealth-validator";
import { useDecryptedEncounters } from "@/lib/useDecryptedEncounters";

export default function CitizenPortalPage() {
  const { isReady, user, language, vaultPassphrase } = useKonsulta();
  const copy = UI_COPY[language];
  const isFil = language === "fil";

  const encounters = useLiveQuery(async () => {
    const db = getDb();
    if (!db) return [];
    const all = await db.encounters.toArray();
    return all.sort(
      (a, b) =>
        new Date(b.encounterDate).getTime() - new Date(a.encounterDate).getTime()
    );
  }, [isReady]);

  const decryptedMap = useDecryptedEncounters(
    encounters,
    vaultPassphrase ?? DEMO_VAULT_PASSPHRASE
  );

  const myVisits = useMemo(() => {
    if (!user || !encounters) return [];
    const myPin = user.philhealthPin ? normalizePin(user.philhealthPin) : "";
    const myName = user.fullName.trim().toLowerCase();

    return encounters
      .map((rec) => ({
        rec,
        phi: decryptedMap[rec.id],
      }))
      .filter(({ phi }) => {
        if (!phi) return false;
        const recordPin = normalizePin(phi.philhealthPin);
        if (myPin && recordPin === myPin) return true;
        return phi.patientFullName.trim().toLowerCase() === myName;
      });
  }, [user, encounters, decryptedMap]);

  const hasFpeRecorded = myVisits.length > 0;

  return (
    <div className="mx-auto max-w-3xl space-y-6 lg:grid lg:max-w-none lg:grid-cols-12 lg:gap-8 lg:space-y-0 pc:gap-10">
      {/* Left Rail: Greeting, Benefit Status & Reminders */}
      <div className="space-y-5 lg:sticky lg:top-20 lg:col-span-5 lg:self-start pc:col-span-4">
        <section className="space-y-1.5">
          <p className="text-sm font-medium text-teal-700">
            {copy.portalGreeting}, {user?.fullName ?? "Ka-Barangay"}
          </p>
          <h1 className="page-title font-semibold tracking-[-0.025em] text-stone-950">
            {copy.navPortal}
          </h1>
          <p className="text-sm text-stone-600 sm:text-base">
            {copy.portalSubtitle}
          </p>
          {user?.philhealthPin && (
            <p className="pt-1 font-mono text-xs text-stone-500">
              PhilHealth PIN: {formatPin(user.philhealthPin)} · Brgy.{" "}
              {user.barangay}
            </p>
          )}
        </section>

        {/* Card 1: Clear Check-up Status */}
        <section
          className={`rounded-2xl border p-5 ${
            hasFpeRecorded
              ? "border-emerald-200 bg-emerald-50/50"
              : "border-stone-200 bg-white"
          }`}
        >
          <div className="flex items-start gap-3.5">
            <span
              className={`mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${
                hasFpeRecorded
                  ? "bg-emerald-600 text-white"
                  : "bg-teal-700 text-white"
              }`}
            >
              {hasFpeRecorded ? (
                <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
              ) : (
                <HeartPulse className="h-5 w-5" aria-hidden="true" />
              )}
            </span>
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-stone-950 sm:text-lg">
                {hasFpeRecorded
                  ? copy.portalCheckupDoneTitle
                  : copy.portalCheckupPendingTitle}
              </h2>
              <p className="mt-1 text-sm leading-relaxed text-stone-700">
                {hasFpeRecorded
                  ? copy.portalCheckupDoneDesc
                  : copy.portalCheckupPendingDesc}
              </p>
              <p className="mt-3 inline-flex flex-wrap items-center gap-1.5 rounded-xl bg-white px-3 py-1.5 text-xs font-medium text-stone-700 ring-1 ring-stone-200">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-teal-700" aria-hidden="true" />
                <span>
                  Barangay {user?.barangay ?? "Malhacan"} · ₱
                  {ANNUAL_CAPITATION_PHP.toLocaleString("en-PH")}/yr free
                </span>
              </p>
            </div>
          </div>
        </section>

        {/* Card 3: Simple Reminders (visible in left column on Laptop/PC) */}
        <section className="hidden rounded-2xl border border-stone-200 bg-white p-5 lg:block">
          <h2 className="flex items-center gap-2 text-base font-semibold text-stone-950">
            <ClipboardCheck className="h-4 w-4 text-teal-700" aria-hidden="true" />
            {copy.portalRemindersTitle}
          </h2>
          <ul className="mt-3 space-y-2 text-sm text-stone-700">
            <li>
              •{" "}
              {isFil
                ? "Magdala po ng kahit anong Valid ID o ang inyong PhilHealth ID."
                : "Bring any valid government ID or your PhilHealth number."}
            </li>
            <li>
              •{" "}
              {isFil
                ? "Walang bayad ang taunang check-up, laboratoryo, at maintenance na gamot sa RHU Meycauayan."
                : "Your annual check-up, lab tests, and maintenance medicines are free under PhilHealth Konsulta."}
            </li>
            <li>
              •{" "}
              {isFil
                ? "Kung kailangan po ng Fasting Blood Sugar (FBS), huwag munang kumain ng 8 oras bago pumunta."
                : "If scheduled for a Fasting Blood Sugar (FBS) test, avoid food for 8 hours before your morning visit."}
            </li>
          </ul>
        </section>
      </div>

      {/* Right Column: Plain-Language Visits, Labs & Medicines */}
      <div className="space-y-5 lg:col-span-7 pc:col-span-8">
        <section className="rounded-2xl border border-stone-200 bg-white">
          <div className="border-b border-stone-200 px-5 py-4">
            <h2 className="text-base font-semibold text-stone-950">
              {copy.portalVisitsTitle}
            </h2>
          </div>

          {myVisits.length === 0 ? (
            <div className="p-6 text-center text-sm text-stone-600">
              {copy.portalNoVisits}
            </div>
          ) : (
            <div className="divide-y divide-stone-200">
              {myVisits.map(({ rec, phi }) => {
                if (!phi) return null;
                const visitDateLabel = new Date(
                  rec.encounterDate
                ).toLocaleDateString("en-PH", {
                  year: "numeric",
                  month: "long",
                  day: "numeric",
                });

                return (
                  <article key={rec.id} className="space-y-4 p-4 sm:p-6">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-base font-semibold text-stone-950">
                          {phi.visitType === "FPE"
                            ? isFil
                              ? "Unang Konsultasyon (FPE)"
                              : "First Health Check-up (FPE)"
                            : "Follow-up Check-up"}
                        </p>
                        <p className="text-sm text-stone-500">
                          {visitDateLabel} · Barangay {phi.barangay}
                          {phi.patientBirthdate && (() => {
                            const age = computeAgeFromBirthdate(phi.patientBirthdate);
                            return age !== null
                              ? ` · ${isFil ? `Edad ${age}` : `Age ${age}`}`
                              : "";
                          })()}
                        </p>
                      </div>
                      <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        {isFil ? "Naitala na" : "Recorded"}
                      </span>
                    </div>

                    {/* Easy-to-read Vitals: 2-col on phone with Finding spanning full row; 3-col on Tablet+ */}
                    <div className="grid grid-cols-2 gap-3 rounded-xl bg-stone-50 p-3.5 text-sm sm:grid-cols-3">
                      <div>
                        <span className="block text-xs text-stone-500">
                          {isFil ? "Presyon (BP)" : "Blood Pressure"}
                        </span>
                        <span className="tabular-nums font-semibold text-stone-950">
                          {phi.vitals.systolicBp ?? "-"}/
                          {phi.vitals.diastolicBp ?? "-"}
                        </span>
                      </div>
                      <div>
                        <span className="block text-xs text-stone-500">
                          {isFil ? "Asukal sa dugo" : "Blood Sugar"}
                        </span>
                        <span className="tabular-nums font-semibold text-stone-950">
                          {phi.vitals.fastingBloodSugarMgDl ?? "-"} mg/dL
                        </span>
                      </div>
                      <div className="col-span-2 sm:col-span-1">
                        <span className="block text-xs text-stone-500">
                          {isFil ? "Pagsusuri" : "Finding"}
                        </span>
                        <span className="font-medium text-stone-900">
                          {lookupIcd10Description(phi.primaryDiagnosisCode)}
                        </span>
                      </div>
                    </div>

                    {/* Free Labs & Free Medicines */}
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <p className="flex items-center gap-1.5 text-xs font-semibold text-stone-700">
                          <FlaskConical
                            className="h-3.5 w-3.5 text-teal-700"
                            aria-hidden="true"
                          />
                          {isFil ? "Libreng Lab Tests" : "Free Lab Tests"}
                        </p>
                        <ul className="mt-2 space-y-1 text-sm text-stone-700">
                          {phi.orderedLabs.length === 0 ? (
                            <li className="text-xs text-stone-400">
                              {isFil ? "Wala pang inirekomenda" : "None ordered"}
                            </li>
                          ) : (
                            phi.orderedLabs.map((id) => {
                              const lab = KONSULTA_LABS.find((l) => l.id === id);
                              return <li key={id}>• {lab?.name ?? id}</li>;
                            })
                          )}
                        </ul>
                      </div>

                      <div>
                        <p className="flex items-center gap-1.5 text-xs font-semibold text-stone-700">
                          <Pill
                            className="h-3.5 w-3.5 text-teal-700"
                            aria-hidden="true"
                          />
                          {isFil ? "Libreng Gamot" : "Free Medicines"}
                        </p>
                        <ul className="mt-2 space-y-1 text-sm text-stone-700">
                          {phi.dispensedMedicines.length === 0 ? (
                            <li className="text-xs text-stone-400">
                              {isFil ? "Wala pang ibinigay" : "None dispensed"}
                            </li>
                          ) : (
                            phi.dispensedMedicines.map((id) => {
                              const med = KONSULTA_MEDICINES.find(
                                (m) => m.id === id
                              );
                              return <li key={id}>• {med?.name ?? id}</li>;
                            })
                          )}
                        </ul>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* Reminders on Phone & Tablet (stacked below Visits) */}
        <section className="rounded-2xl border border-stone-200 bg-white p-5 lg:hidden">
          <h2 className="flex items-center gap-2 text-base font-semibold text-stone-950">
            <ClipboardCheck className="h-4 w-4 text-teal-700" aria-hidden="true" />
            {copy.portalRemindersTitle}
          </h2>
          <ul className="mt-3 space-y-2 text-sm text-stone-700">
            <li>
              •{" "}
              {isFil
                ? "Magdala po ng kahit anong Valid ID o ang inyong PhilHealth ID."
                : "Bring any valid government ID or your PhilHealth number."}
            </li>
            <li>
              •{" "}
              {isFil
                ? "Walang bayad ang taunang check-up, laboratoryo, at maintenance na gamot sa RHU Meycauayan."
                : "Your annual check-up, lab tests, and maintenance medicines are free under PhilHealth Konsulta."}
            </li>
            <li>
              •{" "}
              {isFil
                ? "Kung kailangan po ng Fasting Blood Sugar (FBS), huwag munang kumain ng 8 oras bago pumunta."
                : "If scheduled for a Fasting Blood Sugar (FBS) test, avoid food for 8 hours before your morning visit."}
            </li>
          </ul>
        </section>
      </div>
    </div>
  );
}
