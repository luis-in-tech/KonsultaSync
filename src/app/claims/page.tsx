"use client";

import React, { useEffect, useId, useMemo, useState } from "react";
import Link from "next/link";
import { useLiveQuery } from "dexie-react-hooks";
import {
  ArrowRight,
  Code2,
  Eye,
  FileText,
  Lock,
  Search,
  ShieldAlert,
} from "lucide-react";
import { PayloadInspectorDialog } from "@/components/PayloadInspectorDialog";
import {
  ClaimStatusBadge,
  FilingCountdownBadge,
  TrancheBadge,
} from "@/components/StatusBadges";
import { useKonsulta } from "@/context/KonsultaContext";
import { decryptString } from "@/lib/crypto";
import { type EncounterRecord, getDb } from "@/lib/db";
import {
  type ClaimStatus,
  type ClaimTranche,
  RHU_MEYCAUAYAN_CONFIG,
  computeAgeFromBirthdate,
  formatPin,
  lookupIcd10Description,
} from "@/lib/philhealth-validator";
import { useDecryptedEncounters } from "@/lib/useDecryptedEncounters";

type PreviewTab = "summary" | "envelope" | "xml";

export default function ClaimsRegistryPage() {
  const { isReady, language, vaultPassphrase, isVaultUnlocked, openUnlockModal } =
    useKonsulta();

  const fil = language === "fil";

  const [statusFilter, setStatusFilter] = useState<"ALL" | ClaimStatus>("ALL");
  const [barangayFilter, setBarangayFilter] = useState<string>("ALL");
  const [trancheFilter, setTrancheFilter] = useState<"ALL" | ClaimTranche>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [modalRecord, setModalRecord] = useState<EncounterRecord | null>(null);
  const [previewTab, setPreviewTab] = useState<PreviewTab>("summary");

  const summaryTabId = useId();
  const envelopeTabId = useId();
  const xmlTabId = useId();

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

  const filtered = useMemo(() => {
    const rows = encounters ?? [];
    const q = searchQuery.trim().toLowerCase();

    return rows.filter((rec) => {
      if (statusFilter !== "ALL" && rec.status !== statusFilter) return false;
      if (barangayFilter !== "ALL" && rec.barangay !== barangayFilter)
        return false;
      if (trancheFilter !== "ALL" && rec.tranche !== trancheFilter) return false;
      if (!q) return true;

      const phi = decryptedMap[rec.id];
      const fields = [
        rec.claimNumber,
        rec.barangay,
        rec.beneficiaryCategory,
        rec.philhealthTrackingNo ?? "",
        phi?.patientFullName ?? "",
        phi?.philhealthPin ?? "",
        phi?.primaryDiagnosisCode ?? "",
      ];
      return fields.some((f) => f.toLowerCase().includes(q));
    });
  }, [
    encounters,
    statusFilter,
    barangayFilter,
    trancheFilter,
    searchQuery,
    decryptedMap,
  ]);

  const activeRecord = useMemo(
    () => filtered.find((r) => r.id === selectedId) ?? filtered[0] ?? null,
    [filtered, selectedId]
  );

  const [xmlState, setXmlState] = useState<{
    recordId: string;
    passphrase: string;
    xml: string;
  } | null>(null);

  useEffect(() => {
    let active = true;
    if (!activeRecord || !vaultPassphrase) return;

    decryptString(
      {
        version: "enc_v1",
        iv: activeRecord.pecwsEnvelope.iv,
        salt: activeRecord.pecwsEnvelope.key1,
        ciphertext: activeRecord.pecwsEnvelope.doc,
        maskedPreview: "enc_v1:xml...",
      },
      vaultPassphrase
    )
      .then((xml) => {
        if (active) {
          setXmlState({
            recordId: activeRecord.id,
            passphrase: vaultPassphrase,
            xml,
          });
        }
      })
      .catch(() => {
        if (active) setXmlState(null);
      });

    return () => {
      active = false;
    };
  }, [activeRecord, vaultPassphrase]);

  const activeXml =
    activeRecord &&
    vaultPassphrase &&
    xmlState?.recordId === activeRecord.id &&
    xmlState.passphrase === vaultPassphrase
      ? xmlState.xml
      : null;

  const activePhi = activeRecord ? decryptedMap[activeRecord.id] : undefined;

  return (
    <div className="space-y-6">
      {/* Page Title & Wrap-Free Filter Grid */}
      <section className="space-y-4">
        <div>
          <h1 className="page-title font-semibold tracking-[-0.025em] text-stone-950">
            {fil ? "Lahat ng rekord" : "Claims registry"}
          </h1>
          <p className="mt-1 text-sm text-stone-600">
            {filtered.length} encrypted encounter(s) across{" "}
            {RHU_MEYCAUAYAN_CONFIG.facilityName}.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-12">
          <search className="sm:col-span-2 lg:col-span-5">
            <label htmlFor="registry-search" className="visually-hidden">
              Search claims registry
            </label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400"
                aria-hidden="true"
              />
              <input
                id="registry-search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search ID, patient, ICD-10..."
                className="min-h-11 w-full rounded-xl border border-stone-300 bg-white pl-9 pr-3 text-sm text-stone-950 focus:border-teal-700 focus:outline-none"
              />
            </div>
          </search>

          <div className="lg:col-span-3">
            <label htmlFor="filter-status" className="visually-hidden">
              Filter by status
            </label>
            <select
              id="filter-status"
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as "ALL" | ClaimStatus)
              }
              className="min-h-11 w-full rounded-xl border border-stone-300 bg-white px-3 text-sm text-stone-800 focus:border-teal-700 focus:outline-none"
            >
              <option value="ALL">All statuses</option>
              <option value="OFFLINE_QUEUED">Queued</option>
              <option value="VALIDATION_ERROR">Needs repair</option>
              <option value="SUBMITTED">Submitted</option>
              <option value="PAID">Paid</option>
            </select>
          </div>

          <div className="lg:col-span-2">
            <label htmlFor="filter-barangay" className="visually-hidden">
              Filter by barangay
            </label>
            <select
              id="filter-barangay"
              value={barangayFilter}
              onChange={(e) => setBarangayFilter(e.target.value)}
              className="min-h-11 w-full rounded-xl border border-stone-300 bg-white px-3 text-sm text-stone-800 focus:border-teal-700 focus:outline-none"
            >
              <option value="ALL">All barangays</option>
              {RHU_MEYCAUAYAN_CONFIG.barangays.map((b) => (
                <option key={b} value={b}>
                  Brgy. {b}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-2">
            <label htmlFor="filter-tranche" className="visually-hidden">
              Filter by tranche
            </label>
            <select
              id="filter-tranche"
              value={trancheFilter}
              onChange={(e) =>
                setTrancheFilter(e.target.value as "ALL" | ClaimTranche)
              }
              className="min-h-11 w-full rounded-xl border border-stone-300 bg-white px-3 text-sm text-stone-800 focus:border-teal-700 focus:outline-none"
            >
              <option value="ALL">All tranches</option>
              <option value="TRANCHE_1">Tranche 1</option>
              <option value="TRANCHE_2">Tranche 2</option>
            </select>
          </div>
        </div>
      </section>

      {/* 4-Tier Responsive Master-Detail: Cards (<1024px) | Table + Inspector Below (1024-1439px) | Split-Pane (1440px+) */}
      <div className="space-y-6 pc:grid pc:grid-cols-12 pc:gap-0 pc:space-y-0 pc:overflow-hidden pc:rounded-2xl pc:border pc:border-stone-200 pc:bg-white pc:divide-x pc:divide-stone-200">
        {/* Left List / Table */}
        <section className="min-w-0 pc:col-span-7">
          {/* Phone (< 640px) & Tablet (640-1023px): Touch Claim Cards */}
          <div className="lg:hidden">
            {filtered.length === 0 ? (
              <div className="rounded-2xl border border-stone-200 bg-white p-8 text-center text-sm text-stone-500">
                No matching encounters found.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {filtered.map((rec) => {
                  const phi = decryptedMap[rec.id];
                  const isSelected = activeRecord?.id === rec.id;
                  return (
                    <article
                      key={rec.id}
                      className={`rounded-2xl border bg-white p-4 transition-colors ${
                        isSelected
                          ? "border-teal-600 ring-1 ring-teal-600"
                          : "border-stone-200"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => setSelectedId(rec.id)}
                          className="min-w-0 flex-1 text-left"
                        >
                          <p className="font-mono text-xs font-semibold text-stone-500">
                            {rec.claimNumber}
                          </p>
                          <p className="mt-1 truncate text-base font-semibold text-stone-950">
                            {isVaultUnlocked && phi ? (
                              phi.patientFullName
                            ) : (
                              <span className="font-mono text-xs text-stone-500">
                                {rec.maskedNameCipher}
                              </span>
                            )}
                          </p>
                        </button>
                        <ClaimStatusBadge status={rec.status} />
                      </div>

                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-stone-600">
                        <span>
                          Brgy. {rec.barangay} ·{" "}
                          <span className="font-mono font-semibold text-stone-900">
                            {isVaultUnlocked && phi
                              ? phi.primaryDiagnosisCode
                              : rec.maskedDiagnosisCipher}
                          </span>
                        </span>
                        <TrancheBadge tranche={rec.tranche} />
                      </div>

                      <div className="mt-3 flex items-center justify-between gap-2 border-t border-stone-100 pt-3">
                        <FilingCountdownBadge
                          encounterDate={rec.encounterDate}
                          status={rec.status}
                        />
                        <button
                          type="button"
                          onClick={() => setModalRecord(rec)}
                          className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 px-3 py-1.5 text-xs font-semibold text-stone-800 hover:bg-stone-100"
                        >
                          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                          {fil ? "Tingnan" : "Inspect"}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>

          {/* Laptop (1024-1439px) & PC (1440px+): Clean Semantic Table */}
          <div className="hidden overflow-hidden rounded-2xl border border-stone-200 bg-white lg:block pc:rounded-none pc:border-0">
            <div
              tabIndex={0}
              role="region"
              aria-labelledby="registry-table-caption"
              className="table-wrapper"
            >
              <table className="pipeline-table text-sm">
                <caption id="registry-table-caption" className="visually-hidden">
                  Complete claims registry for RHU Meycauayan.
                </caption>
                <thead>
                  <tr className="border-b border-stone-200 text-xs font-medium text-stone-500">
                    <th scope="col" className="px-4 py-3 pc:px-3">
                      Claim
                    </th>
                    <th scope="col" className="px-3 py-3 pc:px-2.5">
                      Patient
                    </th>
                    <th scope="col" className="px-3 py-3 pc:hidden">
                      Barangay
                    </th>
                    <th scope="col" className="px-3 py-3 pc:px-2.5">
                      Code
                    </th>
                    <th scope="col" className="px-3 py-3 pc:px-2.5">
                      Amount
                    </th>
                    <th scope="col" className="px-3 py-3 pc:hidden">
                      Window
                    </th>
                    <th scope="col" className="px-3 py-3 pc:px-2.5">
                      Status
                    </th>
                    <th scope="col" className="px-4 py-3 text-right pc:px-3">
                      Modal
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {filtered.length === 0 ? (
                    <tr>
                      <td
                        colSpan={8}
                        className="px-4 py-12 text-center text-sm text-stone-500"
                      >
                        No matching encounters found.
                      </td>
                    </tr>
                  ) : (
                    filtered.map((rec) => {
                      const phi = decryptedMap[rec.id];
                      const isSelected = activeRecord?.id === rec.id;
                      return (
                        <tr
                          key={rec.id}
                          onClick={() => setSelectedId(rec.id)}
                          className={`cursor-pointer transition-colors ${
                            isSelected ? "bg-teal-50/40" : ""
                          }`}
                        >
                          <th scope="row" className="whitespace-nowrap px-4 py-3.5 pc:px-3">
                            <span className="font-mono text-xs font-semibold text-stone-950">
                              {rec.claimNumber}
                            </span>
                            <span className="hidden text-xs font-normal text-stone-500 pc:block">
                              Brgy. {rec.barangay}
                            </span>
                          </th>
                          <td className="px-3 py-3.5 pc:max-w-[165px] pc:px-2.5">
                            {isVaultUnlocked && phi ? (
                              <span className="text-sm font-medium text-stone-900">
                                {phi.patientFullName}
                              </span>
                            ) : (
                              <span className="font-mono text-xs text-stone-500">
                                {rec.maskedNameCipher}
                              </span>
                            )}
                          </td>
                          <td className="whitespace-nowrap px-3 py-3.5 text-xs text-stone-600 pc:hidden">
                            {rec.barangay}
                          </td>
                          <td className="whitespace-nowrap px-3 py-3.5 font-mono text-xs pc:px-2.5">
                            {isVaultUnlocked && phi ? (
                              <span className="font-semibold text-stone-900">
                                {phi.primaryDiagnosisCode}
                              </span>
                            ) : (
                              <span className="text-stone-500">
                                {rec.maskedDiagnosisCipher}
                              </span>
                            )}
                          </td>
                          <td className="whitespace-nowrap px-3 py-3.5 pc:px-2.5">
                            <TrancheBadge tranche={rec.tranche} />
                          </td>
                          <td className="whitespace-nowrap px-3 py-3.5 pc:hidden">
                            <FilingCountdownBadge
                              encounterDate={rec.encounterDate}
                              status={rec.status}
                            />
                          </td>
                          <td className="whitespace-nowrap px-3 py-3.5 pc:px-2.5">
                            <ClaimStatusBadge status={rec.status} />
                          </td>
                          <td
                            className="whitespace-nowrap px-4 py-3.5 text-right pc:px-3"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              onClick={() => setModalRecord(rec)}
                              aria-label={`Open full payload inspector for ${rec.claimNumber}`}
                              className="inline-flex min-h-10 items-center justify-center rounded-lg px-2.5 py-1 text-xs font-medium text-stone-600 hover:bg-stone-100 hover:text-stone-950"
                            >
                              <Eye className="h-4 w-4" aria-hidden="true" />
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* Right / Bottom Live Inspector Canvas */}
        <aside
          aria-label="Live claim payload preview"
          className="min-w-0 overflow-hidden rounded-2xl border border-stone-200 bg-white pc:col-span-5 pc:rounded-none pc:border-0 pc:bg-stone-50/30"
        >
          {!activeRecord ? (
            <div className="p-10 text-center text-sm text-stone-500">
              Select a claim row to inspect its encrypted PECWS 3.0 payload.
            </div>
          ) : (
            <div className="flex h-full flex-col">
              <div className="border-b border-stone-200 bg-white p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-sm font-semibold text-stone-950">
                    {activeRecord.claimNumber}
                  </span>
                  <ClaimStatusBadge status={activeRecord.status} />
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-3">
                  <TrancheBadge tranche={activeRecord.tranche} />
                  <FilingCountdownBadge
                    encounterDate={activeRecord.encounterDate}
                    status={activeRecord.status}
                  />
                </div>
                {activeRecord.status === "VALIDATION_ERROR" && (
                  <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-stone-200 border-l-4 border-l-rose-600 bg-rose-50/40 px-3 py-2 text-xs">
                    <span className="flex items-center gap-1.5 font-medium text-rose-900">
                      <ShieldAlert
                        className="h-3.5 w-3.5 shrink-0 text-rose-600"
                        aria-hidden="true"
                      />
                      {activeRecord.validationErrors.length} defect(s) detected
                    </span>
                    <Link
                      href="/sync"
                      className="inline-flex items-center gap-1 font-semibold text-rose-700 hover:text-rose-800"
                    >
                      Fix
                      <ArrowRight className="h-3 w-3" aria-hidden="true" />
                    </Link>
                  </div>
                )}
              </div>

              <div
                role="tablist"
                aria-label="Preview format"
                className="clinical-tablist border-b border-stone-200 bg-stone-50/70 px-3"
              >
                <button
                  id={summaryTabId}
                  type="button"
                  role="tab"
                  aria-selected={previewTab === "summary"}
                  onClick={() => setPreviewTab("summary")}
                  className="inline-flex items-center gap-1.5"
                >
                  <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                  Summary
                </button>
                <button
                  id={envelopeTabId}
                  type="button"
                  role="tab"
                  aria-selected={previewTab === "envelope"}
                  onClick={() => setPreviewTab("envelope")}
                  className="inline-flex items-center gap-1.5"
                >
                  <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                  Envelope
                </button>
                <button
                  id={xmlTabId}
                  type="button"
                  role="tab"
                  aria-selected={previewTab === "xml"}
                  onClick={() => setPreviewTab("xml")}
                  className="inline-flex items-center gap-1.5"
                >
                  <Code2 className="h-3.5 w-3.5" aria-hidden="true" />
                  XML
                </button>
              </div>

              <div className="workbench-pane max-h-[420px] flex-1 bg-white p-4 sm:p-5">
                {previewTab === "summary" && (
                  <div role="tabpanel" aria-labelledby={summaryTabId}>
                    {!isVaultUnlocked || !activePhi ? (
                      <div className="rounded-xl border border-stone-200 bg-stone-50 p-5 text-center">
                        <Lock
                          className="mx-auto h-5 w-5 text-stone-500"
                          aria-hidden="true"
                        />
                        <p className="mt-2 text-sm font-semibold text-stone-900">
                          PHI masked
                        </p>
                        <p className="mt-1 font-mono text-xs text-stone-500">
                          {activeRecord.maskedNameCipher}
                        </p>
                        <button
                          type="button"
                          onClick={openUnlockModal}
                          className="mt-3 min-h-10 rounded-xl bg-teal-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-teal-800"
                        >
                          Unlock vault
                        </button>
                      </div>
                    ) : (
                      <dl className="divide-y divide-stone-100 text-xs sm:text-sm">
                        <div className="pb-3">
                          <dt className="text-xs text-stone-500">Patient & PIN</dt>
                          <dd className="mt-0.5 text-sm font-semibold text-stone-950">
                            {activePhi.patientFullName}
                          </dd>
                          <dd className="font-mono text-xs text-stone-500">
                            {formatPin(activePhi.philhealthPin)}
                          </dd>
                          {(activePhi.patientBirthdate || activePhi.patientSex) && (
                            <dd className="mt-0.5 text-xs text-stone-600">
                              DOB: {activePhi.patientBirthdate ?? "—"}{" "}
                              {(() => {
                                const age = computeAgeFromBirthdate(
                                  activePhi.patientBirthdate
                                );
                                return age !== null ? `(${age} yrs)` : "";
                              })()} · {activePhi.patientSex ?? "—"}
                              {activePhi.patientContactNumber
                                ? ` · ${activePhi.patientContactNumber}`
                                : ""}
                            </dd>
                          )}
                        </div>
                        <div className="grid grid-cols-2 gap-3 py-3">
                          <div>
                            <dt className="text-xs text-stone-500">Blood pressure</dt>
                            <dd className="tabular-nums mt-0.5 font-mono text-sm font-semibold text-stone-950">
                              {activePhi.vitals.systolicBp ?? "—"}/
                              {activePhi.vitals.diastolicBp ?? "—"} mmHg
                            </dd>
                          </div>
                          <div>
                            <dt className="text-xs text-stone-500">FBS glucose</dt>
                            <dd className="tabular-nums mt-0.5 font-mono text-sm font-semibold text-stone-950">
                              {activePhi.vitals.fastingBloodSugarMgDl ?? "—"}{" "}
                              mg/dL
                            </dd>
                          </div>
                        </div>
                        <div className="py-3">
                          <dt className="text-xs text-stone-500">Diagnosis</dt>
                          <dd className="mt-0.5 font-medium text-stone-900">
                            <span className="font-mono font-semibold text-teal-800">
                              {activePhi.primaryDiagnosisCode}
                            </span>{" "}
                            —{" "}
                            {lookupIcd10Description(
                              activePhi.primaryDiagnosisCode
                            )}
                          </dd>
                        </div>
                        <div className="pt-3">
                          <dt className="text-xs text-stone-500">Konsulta package</dt>
                          <dd className="mt-0.5 text-stone-700">
                            {activePhi.orderedLabs.length} lab(s) ·{" "}
                            {activePhi.dispensedMedicines.length} medicine(s)
                          </dd>
                        </div>
                      </dl>
                    )}
                  </div>
                )}

                {previewTab === "envelope" && (
                  <div role="tabpanel" aria-labelledby={envelopeTabId}>
                    <pre className="overflow-auto rounded-xl bg-stone-950 p-3.5 font-mono text-xs leading-relaxed text-stone-200">
                      {JSON.stringify(activeRecord.pecwsEnvelope, null, 2)}
                    </pre>
                  </div>
                )}

                {previewTab === "xml" && (
                  <div role="tabpanel" aria-labelledby={xmlTabId}>
                    {!isVaultUnlocked || !activeXml ? (
                      <div className="rounded-xl border border-stone-200 bg-stone-50 p-5 text-center">
                        <Lock
                          className="mx-auto h-5 w-5 text-stone-500"
                          aria-hidden="true"
                        />
                        <p className="mt-2 text-xs font-medium text-stone-700">
                          Unlock MHO Vault to inspect decrypted XML.
                        </p>
                        <button
                          type="button"
                          onClick={openUnlockModal}
                          className="mt-3 min-h-10 rounded-xl bg-teal-700 px-3.5 py-1.5 text-xs font-semibold text-white"
                        >
                          Unlock vault
                        </button>
                      </div>
                    ) : (
                      <pre className="overflow-auto rounded-xl bg-stone-950 p-3.5 font-mono text-xs leading-relaxed text-stone-200">
                        {activeXml}
                      </pre>
                    )}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-stone-200 bg-stone-50/70 px-4 py-3 sm:px-5">
                <span className="font-mono text-xs text-stone-500">
                  SHA-256: {activeRecord.pecwsEnvelope.hash.slice(0, 14)}...
                </span>
                <button
                  type="button"
                  onClick={() => setModalRecord(activeRecord)}
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-stone-800 hover:bg-stone-50"
                >
                  <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                  Expand
                </button>
              </div>
            </div>
          )}
        </aside>
      </div>

      <PayloadInspectorDialog
        record={modalRecord}
        onClose={() => setModalRecord(null)}
      />
    </div>
  );
}
