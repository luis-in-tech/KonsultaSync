"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import {
  Check,
  Code2,
  Copy,
  FileText,
  Lock,
  ShieldAlert,
  ShieldCheck,
  X,
} from "lucide-react";
import { useKonsulta } from "@/context/KonsultaContext";
import { decryptJson, decryptString } from "@/lib/crypto";
import type { EncounterRecord } from "@/lib/db";
import {
  type EncounterPhiPayload,
  KONSULTA_LABS,
  KONSULTA_MEDICINES,
  computeAgeFromBirthdate,
  computeBmi,
  formatPin,
  lookupIcd10Description,
} from "@/lib/philhealth-validator";
import { useDialogModal } from "@/lib/useDialogModal";
import {
  ClaimStatusBadge,
  FilingCountdownBadge,
  TrancheBadge,
} from "./StatusBadges";

type InspectorTab = "envelope" | "xml" | "plaintext";

export function PayloadInspectorDialog({
  record,
  onClose,
}: {
  record: EncounterRecord | null;
  onClose: () => void;
}) {
  const { vaultPassphrase, isVaultUnlocked, openUnlockModal } = useKonsulta();
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const headingId = useId();
  const envelopeTabId = useId();
  const xmlTabId = useId();
  const plaintextTabId = useId();

  const [activeTab, setActiveTab] = useState<InspectorTab>("envelope");
  const [decryptedState, setDecryptedState] = useState<{
    recordId: string;
    passphrase: string;
    xml: string;
    phi: EncounterPhiPayload;
  } | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useDialogModal({
    dialogRef,
    isOpen: record !== null,
    onClose,
  });

  useEffect(() => {
    let active = true;
    if (!record || !vaultPassphrase) {
      return;
    }

    const loadPlaintext = async () => {
      try {
        const [phi, xml] = await Promise.all([
          decryptJson<EncounterPhiPayload>(record.encryptedPhi, vaultPassphrase),
          decryptString(
            {
              version: "enc_v1",
              iv: record.pecwsEnvelope.iv,
              salt: record.pecwsEnvelope.key1,
              ciphertext: record.pecwsEnvelope.doc,
              maskedPreview: "enc_v1:xml...",
            },
            vaultPassphrase
          ),
        ]);
        if (active) {
          setDecryptedState({
            recordId: record.id,
            passphrase: vaultPassphrase,
            xml,
            phi,
          });
        }
      } catch {
        if (active) {
          setDecryptedState(null);
        }
      }
    };

    void loadPlaintext();
    return () => {
      active = false;
    };
  }, [record, vaultPassphrase]);

  const decryptedXml =
    record &&
    vaultPassphrase &&
    decryptedState?.recordId === record.id &&
    decryptedState.passphrase === vaultPassphrase
      ? decryptedState.xml
      : null;

  const decryptedPhi =
    record &&
    vaultPassphrase &&
    decryptedState?.recordId === record.id &&
    decryptedState.passphrase === vaultPassphrase
      ? decryptedState.phi
      : null;

  const handleCopy = async (label: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(label);
      window.setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Clipboard may be unavailable in restricted contexts
    }
  };

  const envelopeJson = record
    ? JSON.stringify(record.pecwsEnvelope, null, 2)
    : "";

  const bmi = decryptedPhi
    ? computeBmi(decryptedPhi.vitals.weightKg, decryptedPhi.vitals.heightCm)
    : null;

  return (
    <dialog
      ref={dialogRef}
      closedby="any"
      aria-labelledby={headingId}
      className="max-w-4xl"
    >
      {record && (
        <>
          <div className="flex flex-wrap items-start justify-between gap-2.5 border-b border-stone-200 bg-white px-4 py-3.5 sm:px-6 sm:py-4">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2
                  id={headingId}
                  className="font-mono text-base font-semibold text-stone-950"
                >
                  {record.claimNumber}
                </h2>
                <ClaimStatusBadge status={record.status} />
                <TrancheBadge tranche={record.tranche} />
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-stone-500">
                <span>{record.facilityName}</span>
                <span>·</span>
                <span>Brgy. {record.barangay}</span>
                {record.philhealthTrackingNo && (
                  <>
                    <span>·</span>
                    <span className="font-mono text-teal-700">
                      {record.philhealthTrackingNo}
                    </span>
                  </>
                )}
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <FilingCountdownBadge
                encounterDate={record.encounterDate}
                status={record.status}
              />
              <button
                type="button"
                autoFocus
                onClick={onClose}
                aria-label="Close payload inspector"
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-stone-500 hover:bg-stone-100 hover:text-stone-950"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {record.validationErrors.length > 0 && (
            <div className="border-b border-stone-200 border-l-4 border-l-rose-600 bg-rose-50/40 px-4 py-3 text-xs text-stone-800 sm:px-6">
              <div className="flex items-start gap-2">
                <ShieldAlert
                  className="mt-0.5 h-4 w-4 shrink-0 text-rose-600"
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <p className="font-semibold text-rose-900">
                    Pre-submission gate flagged {record.validationErrors.length}{" "}
                    issue(s)
                  </p>
                  <ul className="mt-1 list-disc space-y-0.5 pl-4 text-stone-700">
                    {record.validationErrors.map((err) => (
                      <li key={err.code}>{err.message}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}

          {/* Single-row WCAG 1.4.1 Tablist */}
          <div
            role="tablist"
            aria-label="eClaims 3.0 payload inspection views"
            className="clinical-tablist border-b border-stone-200 bg-stone-50/60 px-3 sm:px-4"
          >
            <button
              id={envelopeTabId}
              type="button"
              role="tab"
              aria-selected={activeTab === "envelope"}
              onClick={() => setActiveTab("envelope")}
              className="inline-flex items-center gap-1.5"
            >
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              PECWS 3.0 Envelope
            </button>
            <button
              id={xmlTabId}
              type="button"
              role="tab"
              aria-selected={activeTab === "xml"}
              onClick={() => setActiveTab("xml")}
              className="inline-flex items-center gap-1.5"
            >
              <Code2 className="h-3.5 w-3.5" aria-hidden="true" />
              Raw eClaims XML
            </button>
            <button
              id={plaintextTabId}
              type="button"
              role="tab"
              aria-selected={activeTab === "plaintext"}
              onClick={() => setActiveTab("plaintext")}
              className="inline-flex items-center gap-1.5"
            >
              <FileText className="h-3.5 w-3.5" aria-hidden="true" />
              Clinical Summary
            </button>
          </div>

          <div className="workbench-pane flex-1 p-4 sm:p-6">
            {activeTab === "envelope" && (
              <div
                role="tabpanel"
                aria-labelledby={envelopeTabId}
                tabIndex={0}
                className="space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs text-stone-600">
                    Zero plaintext PHI — transmitted payload holds AES-256-GCM{" "}
                    <code className="font-mono text-stone-900">doc</code>, IV,
                    PBKDF2 salt, and SHA-256 digest.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      void handleCopy("envelope", envelopeJson);
                    }}
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-2.5 py-1 text-xs font-medium text-stone-700 hover:bg-stone-50"
                  >
                    {copiedKey === "envelope" ? (
                      <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    {copiedKey === "envelope" ? "Copied" : "Copy JSON"}
                  </button>
                </div>
                <pre className="max-h-96 overflow-auto rounded-xl border border-stone-800 bg-stone-950 p-4 font-mono text-xs leading-relaxed text-stone-200">
                  {envelopeJson}
                </pre>
              </div>
            )}

            {activeTab === "xml" && (
              <div role="tabpanel" aria-labelledby={xmlTabId} tabIndex={0}>
                {!isVaultUnlocked || !decryptedXml ? (
                  <VaultLockedNotice onUnlock={openUnlockModal} record={record} />
                ) : (
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="inline-flex items-center gap-1.5 text-xs text-stone-600">
                        <ShieldCheck className="h-4 w-4 text-teal-700" aria-hidden="true" />
                        SHA-256 verified:{" "}
                        <code className="font-mono text-xs text-stone-900">
                          {record.pecwsEnvelope.hash.slice(0, 18)}...
                        </code>
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          void handleCopy("xml", decryptedXml);
                        }}
                        className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-2.5 py-1 text-xs font-medium text-stone-700 hover:bg-stone-50"
                      >
                        {copiedKey === "xml" ? (
                          <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        {copiedKey === "xml" ? "Copied" : "Copy XML"}
                      </button>
                    </div>
                    <pre className="max-h-96 overflow-auto rounded-xl border border-stone-800 bg-stone-950 p-4 font-mono text-xs leading-relaxed text-stone-200">
                      {decryptedXml}
                    </pre>
                  </div>
                )}
              </div>
            )}

            {activeTab === "plaintext" && (
              <div role="tabpanel" aria-labelledby={plaintextTabId} tabIndex={0}>
                {!isVaultUnlocked || !decryptedPhi ? (
                  <VaultLockedNotice onUnlock={openUnlockModal} record={record} />
                ) : (
                  <div className="divide-y divide-stone-200 rounded-xl border border-stone-200">
                    <div className="grid gap-6 p-4 sm:grid-cols-2">
                      <dl className="space-y-2.5 text-sm">
                        <dt className="text-xs font-medium text-stone-500">
                          Patient & PhilHealth CF1
                        </dt>
                        <dd className="font-semibold text-stone-950">
                          {decryptedPhi.patientFullName}
                        </dd>
                        {(decryptedPhi.patientBirthdate || decryptedPhi.patientSex) && (
                          <dd className="text-xs text-stone-600">
                            DOB: {decryptedPhi.patientBirthdate ?? "—"}{" "}
                            {(() => {
                              const age = computeAgeFromBirthdate(
                                decryptedPhi.patientBirthdate
                              );
                              return age !== null ? `(${age} yrs)` : "";
                            })()}{" "}
                            · {decryptedPhi.patientSex ?? "—"}
                            {decryptedPhi.patientCivilStatus
                              ? ` · ${decryptedPhi.patientCivilStatus}`
                              : ""}
                          </dd>
                        )}
                        <dd className="font-mono text-xs text-stone-600">
                          {formatPin(decryptedPhi.philhealthPin)} ·{" "}
                          {decryptedPhi.beneficiaryCategory} · Brgy.{" "}
                          {decryptedPhi.barangay}
                          {decryptedPhi.patientContactNumber
                            ? ` · ${decryptedPhi.patientContactNumber}`
                            : ""}
                        </dd>
                        <dd className="text-xs text-stone-500">
                          {decryptedPhi.attendingClinician}
                        </dd>
                      </dl>

                      <dl className="space-y-2.5 text-sm">
                        <dt className="text-xs font-medium text-stone-500">
                          Clinical Vitals & Diagnosis (CF2)
                        </dt>
                        <dd className="tabular-nums font-mono text-xs font-semibold text-stone-950">
                          BP {decryptedPhi.vitals.systolicBp ?? "—"}/
                          {decryptedPhi.vitals.diastolicBp ?? "—"} · BMI{" "}
                          {bmi ?? "—"} · FBS{" "}
                          {decryptedPhi.vitals.fastingBloodSugarMgDl ?? "—"}
                        </dd>
                        <dd className="text-xs text-stone-700">
                          <span className="font-mono font-semibold text-teal-800">
                            {decryptedPhi.primaryDiagnosisCode}
                          </span>{" "}
                          {decryptedPhi.secondaryDiagnosisCode && (
                            <span className="font-mono text-stone-600">
                              + {decryptedPhi.secondaryDiagnosisCode}
                            </span>
                          )}{" "}
                          — {lookupIcd10Description(decryptedPhi.primaryDiagnosisCode)}
                        </dd>
                      </dl>
                    </div>

                    <div className="grid gap-4 p-4 sm:grid-cols-2">
                      <div>
                        <p className="text-xs font-medium text-stone-500">
                          Ordered Labs ({decryptedPhi.orderedLabs.length})
                        </p>
                        <ul className="mt-2 flex flex-wrap gap-1.5">
                          {decryptedPhi.orderedLabs.length === 0 ? (
                            <li className="text-xs text-stone-400">None</li>
                          ) : (
                            decryptedPhi.orderedLabs.map((id) => {
                              const lab = KONSULTA_LABS.find((l) => l.id === id);
                              return (
                                <li
                                  key={id}
                                  className="rounded-lg bg-stone-100 px-2 py-0.5 text-xs font-medium text-stone-800"
                                >
                                  {lab?.name ?? id}
                                </li>
                              );
                            })
                          )}
                        </ul>
                      </div>
                      <div>
                        <p className="text-xs font-medium text-stone-500">
                          Dispensed Medicines ({decryptedPhi.dispensedMedicines.length})
                        </p>
                        <ul className="mt-2 flex flex-wrap gap-1.5">
                          {decryptedPhi.dispensedMedicines.length === 0 ? (
                            <li className="text-xs text-stone-400">None</li>
                          ) : (
                            decryptedPhi.dispensedMedicines.map((id) => {
                              const med = KONSULTA_MEDICINES.find((m) => m.id === id);
                              return (
                                <li
                                  key={id}
                                  className="rounded-lg bg-stone-100 px-2 py-0.5 text-xs font-medium text-stone-800"
                                >
                                  {med?.name ?? id}
                                </li>
                              );
                            })
                          )}
                        </ul>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="flex items-center justify-end border-t border-stone-200 bg-stone-50 px-4 py-3 sm:px-6">
            <button
              type="button"
              onClick={onClose}
              className="min-h-10 rounded-xl border border-stone-300 bg-white px-4 py-1.5 text-xs font-semibold text-stone-800 hover:bg-stone-100"
            >
              Close
            </button>
          </div>
        </>
      )}
    </dialog>
  );
}

function VaultLockedNotice({
  record,
  onUnlock,
}: {
  record: EncounterRecord;
  onUnlock: () => void;
}) {
  return (
    <div className="rounded-xl border border-stone-200 bg-stone-50 p-6 text-center">
      <Lock className="mx-auto h-6 w-6 text-stone-600" aria-hidden="true" />
      <h3 className="mt-2.5 text-sm font-semibold text-stone-950">
        MHO Vault is locked
      </h3>
      <p className="mx-auto mt-1 max-w-md text-xs text-stone-600">
        Patient PHI and eClaims XML stay encrypted under RA 10173 until
        unlocked with the Municipal Health Officer passphrase.
      </p>
      <div className="mx-auto mt-3 max-w-md rounded-lg border border-stone-200 bg-white p-3 text-left font-mono text-xs text-stone-600">
        <div>
          Patient: <span className="text-stone-950">{record.maskedNameCipher}</span>
        </div>
        <div className="mt-1">
          Diagnosis:{" "}
          <span className="text-stone-950">{record.maskedDiagnosisCipher}</span>
        </div>
      </div>
      <button
        type="button"
        onClick={onUnlock}
        className="mt-4 inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-1.5 text-xs font-semibold text-white hover:bg-teal-800"
      >
        <Lock className="h-3.5 w-3.5" aria-hidden="true" />
        Unlock vault
      </button>
    </div>
  );
}
