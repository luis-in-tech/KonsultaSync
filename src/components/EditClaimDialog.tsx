"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import { AlertCircle, CheckCircle2, Lock, Wrench, X } from "lucide-react";
import { PhilippineLocationFields } from "@/components/PhilippineLocationFields";
import { useKonsulta } from "@/context/KonsultaContext";
import { decryptJson } from "@/lib/crypto";
import { type EncounterRecord, reencryptAndSaveEncounter } from "@/lib/db";
import { DEFAULT_PH_ADDRESS } from "@/lib/ph-locations";
import {
  type EncounterPhiPayload,
  type PatientSex,
  autoRectifyEncounterPhi,
  validateEncounterPhi,
} from "@/lib/philhealth-validator";
import { useDialogModal } from "@/lib/useDialogModal";

export function EditClaimDialog({
  record,
  onClose,
  onSaved,
}: {
  record: EncounterRecord | null;
  onClose: () => void;
  onSaved: (updated: EncounterRecord) => void;
}) {
  const { language, vaultPassphrase, openUnlockModal, showToast } =
    useKonsulta();
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const headingId = useId();

  const [decodedState, setDecodedState] = useState<{
    recordId: string;
    passphrase: string;
    phi: EncounterPhiPayload;
  } | null>(null);
  const [editedPhi, setEditedPhi] = useState<EncounterPhiPayload | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useDialogModal({
    dialogRef,
    isOpen: record !== null,
    onClose: () => {
      setEditedPhi(null);
      setLoadError(null);
      onClose();
    },
  });

  useEffect(() => {
    let active = true;
    if (!record || !vaultPassphrase) {
      return;
    }

    decryptJson<EncounterPhiPayload>(record.encryptedPhi, vaultPassphrase)
      .then((decoded) => {
        if (active) {
          setDecodedState({
            recordId: record.id,
            passphrase: vaultPassphrase,
            phi: decoded,
          });
          setEditedPhi(decoded);
          setLoadError(null);
        }
      })
      .catch(() => {
        if (active) {
          setDecodedState(null);
          setEditedPhi(null);
          setLoadError("Unable to decrypt claim payload with current Vault key.");
        }
      });

    return () => {
      active = false;
    };
  }, [record, vaultPassphrase]);

  const phi =
    record &&
    vaultPassphrase &&
    decodedState?.recordId === record.id &&
    decodedState.passphrase === vaultPassphrase
      ? (editedPhi ?? decodedState.phi)
      : null;

  const setPhi = (nextPhi: EncounterPhiPayload) => {
    setEditedPhi(nextPhi);
  };

  const liveValidation = phi ? validateEncounterPhi(phi) : null;

  const handleAutoFillFixes = () => {
    if (!phi) return;
    const { rectified } = autoRectifyEncounterPhi(phi);
    setPhi(rectified);
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!record || !phi || !vaultPassphrase) return;

    setIsSaving(true);
    try {
      const updated = await reencryptAndSaveEncounter({
        existing: record,
        updatedPhi: phi,
        passphrase: vaultPassphrase,
        wasRectified: true,
        rectificationNotes: `Manually edited and re-encrypted claim ${record.claimNumber} in Batch Validation Gate.`,
      });
      showToast(
        updated.validationPassed
          ? `Claim ${updated.claimNumber} validated & queued for PECWS 3.0 transmission.`
          : `Saved ${updated.claimNumber}, but ${updated.validationErrors.length} validation error(s) remain.`,
        updated.validationPassed ? "emerald" : "amber"
      );
      onSaved(updated);
      onClose();
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      closedby="any"
      aria-labelledby={headingId}
      className="max-w-2xl"
    >
      {record && (
        <>
          <div className="flex items-center justify-between gap-3 border-b border-stone-200 bg-white px-4 py-3.5 sm:px-6 sm:py-4">
            <div className="min-w-0">
              <h2 id={headingId} className="truncate text-sm font-semibold text-stone-950">
                Edit claim{" "}
                <span className="font-mono text-teal-700">
                  {record.claimNumber}
                </span>
              </h2>
              <p className="truncate text-xs text-stone-500">
                PhilHealth eClaims 3.0 validation gate repair
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close edit claim modal"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-stone-500 hover:bg-stone-100 hover:text-stone-950"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {!vaultPassphrase || !phi ? (
            <div className="space-y-4 p-4 text-center sm:p-6">
              <Lock className="mx-auto h-6 w-6 text-stone-600" aria-hidden="true" />
              <p className="text-sm font-medium text-stone-900">
                {loadError ??
                  "Unlock the MHO Vault to edit and re-encrypt this patient record."}
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                <button
                  type="button"
                  onClick={openUnlockModal}
                  className="min-h-11 rounded-xl bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800"
                >
                  Unlock vault
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-11 rounded-xl border border-stone-300 px-4 py-2 text-xs font-medium text-stone-700"
                >
                  Close
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="workbench-pane flex-1 space-y-4 p-4 sm:p-6">
              {liveValidation && (
                <div
                  className={`rounded-xl border border-stone-200 border-l-2 p-3.5 text-xs ${
                    liveValidation.valid
                      ? "border-l-emerald-600 bg-emerald-50/40 text-stone-800"
                      : "border-l-rose-600 bg-rose-50/40 text-stone-800"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-stone-950">
                      {liveValidation.valid ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                      ) : (
                        <AlertCircle className="h-4 w-4 text-rose-600" aria-hidden="true" />
                      )}
                      {liveValidation.valid
                        ? "All eClaims 3.0 rules satisfied"
                        : `${liveValidation.errors.length} rule violation(s) remaining`}
                    </span>
                    {!liveValidation.valid && (
                      <button
                        type="button"
                        onClick={handleAutoFillFixes}
                        className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-teal-700 px-3 py-1 text-xs font-semibold text-white hover:bg-teal-800"
                      >
                        <Wrench className="h-3.5 w-3.5" aria-hidden="true" />
                        Apply suggested repairs
                      </button>
                    )}
                  </div>
                  {!liveValidation.valid && (
                    <ul className="mt-2 list-disc space-y-1 pl-4 text-stone-700">
                      {liveValidation.errors.map((err) => (
                        <li key={err.code}>{err.message}</li>
                      ))}
                    </ul>
                  )}
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="edit-patient-name"
                    className="mb-1 block text-xs font-medium text-stone-700"
                  >
                    Patient full name
                  </label>
                  <input
                    id="edit-patient-name"
                    type="text"
                    required
                    value={phi.patientFullName}
                    onChange={(e) =>
                      setPhi({ ...phi, patientFullName: e.target.value })
                    }
                    className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm text-stone-950 focus:border-teal-700 focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="edit-patient-birthdate"
                    className="mb-1 block text-xs font-medium text-stone-700"
                  >
                    Birthday (Date of Birth)
                  </label>
                  <input
                    id="edit-patient-birthdate"
                    type="date"
                    min="1900-01-01"
                    max={new Date().toISOString().slice(0, 10)}
                    value={phi.patientBirthdate ?? ""}
                    onChange={(e) =>
                      setPhi({
                        ...phi,
                        patientBirthdate: e.target.value || undefined,
                      })
                    }
                    className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm text-stone-950 focus:border-teal-700 focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="edit-patient-sex"
                    className="mb-1 block text-xs font-medium text-stone-700"
                  >
                    Sex
                  </label>
                  <select
                    id="edit-patient-sex"
                    value={phi.patientSex ?? "Female"}
                    onChange={(e) =>
                      setPhi({
                        ...phi,
                        patientSex: e.target.value as PatientSex,
                      })
                    }
                    className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-stone-950 focus:border-teal-700 focus:outline-none"
                  >
                    <option value="Female">Female</option>
                    <option value="Male">Male</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="edit-pin"
                    className="mb-1 block text-xs font-medium text-stone-700"
                  >
                    12-digit PhilHealth PIN
                  </label>
                  <input
                    id="edit-pin"
                    type="text"
                    inputMode="numeric"
                    autoCorrect="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    required
                    value={phi.philhealthPin}
                    onChange={(e) =>
                      setPhi({ ...phi, philhealthPin: e.target.value })
                    }
                    className="w-full rounded-xl border border-stone-300 px-3 py-2 font-mono text-sm text-stone-950 focus:border-teal-700 focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="edit-systolic"
                    className="mb-1 block text-xs font-medium text-stone-700"
                  >
                    Systolic BP (mmHg)
                  </label>
                  <input
                    id="edit-systolic"
                    type="text"
                    inputMode="numeric"
                    value={phi.vitals.systolicBp ?? ""}
                    onChange={(e) => {
                      const val = e.target.value.trim();
                      setPhi({
                        ...phi,
                        vitals: {
                          ...phi.vitals,
                          systolicBp: val === "" ? null : Number(val),
                        },
                      });
                    }}
                    className="w-full rounded-xl border border-stone-300 px-3 py-2 font-mono text-sm text-stone-950 focus:border-teal-700 focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="edit-diastolic"
                    className="mb-1 block text-xs font-medium text-stone-700"
                  >
                    Diastolic BP (mmHg)
                  </label>
                  <input
                    id="edit-diastolic"
                    type="text"
                    inputMode="numeric"
                    value={phi.vitals.diastolicBp ?? ""}
                    onChange={(e) => {
                      const val = e.target.value.trim();
                      setPhi({
                        ...phi,
                        vitals: {
                          ...phi.vitals,
                          diastolicBp: val === "" ? null : Number(val),
                        },
                      });
                    }}
                    className="w-full rounded-xl border border-stone-300 px-3 py-2 font-mono text-sm text-stone-950 focus:border-teal-700 focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="edit-pdx"
                    className="mb-1 block text-xs font-medium text-stone-700"
                  >
                    Primary diagnosis (PDx)
                  </label>
                  <input
                    id="edit-pdx"
                    type="text"
                    autoCorrect="off"
                    autoCapitalize="characters"
                    spellCheck={false}
                    value={phi.primaryDiagnosisCode}
                    onChange={(e) =>
                      setPhi({ ...phi, primaryDiagnosisCode: e.target.value })
                    }
                    className="w-full rounded-xl border border-stone-300 px-3 py-2 font-mono text-sm text-stone-950 focus:border-teal-700 focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="edit-sdx"
                    className="mb-1 block text-xs font-medium text-stone-700"
                  >
                    Secondary manifestation (SDx)
                  </label>
                  <input
                    id="edit-sdx"
                    type="text"
                    autoCorrect="off"
                    autoCapitalize="characters"
                    spellCheck={false}
                    value={phi.secondaryDiagnosisCode}
                    onChange={(e) =>
                      setPhi({ ...phi, secondaryDiagnosisCode: e.target.value })
                    }
                    className="w-full rounded-xl border border-stone-300 px-3 py-2 font-mono text-sm text-stone-950 focus:border-teal-700 focus:outline-none"
                  />
                </div>
              </div>

              <PhilippineLocationFields
                idPrefix="edit"
                compact
                language={language}
                value={{
                  region: phi.region ?? DEFAULT_PH_ADDRESS.region,
                  city: phi.city ?? DEFAULT_PH_ADDRESS.city,
                  barangay: phi.barangay || DEFAULT_PH_ADDRESS.barangay,
                  streetAddress:
                    phi.streetAddress ?? DEFAULT_PH_ADDRESS.streetAddress,
                }}
                onChange={(nextAddr) =>
                  setPhi({
                    ...phi,
                    region: nextAddr.region,
                    city: nextAddr.city,
                    barangay: nextAddr.barangay,
                    streetAddress: nextAddr.streetAddress,
                  })
                }
              />

              <fieldset className="rounded-xl border border-stone-200 bg-stone-50/70 p-3.5">
                <legend className="px-1 text-xs font-medium text-stone-700">
                  Mandatory documentary attestations
                </legend>
                <div className="mt-1 flex flex-col gap-2.5 sm:flex-row sm:gap-6">
                  <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-stone-800">
                    <input
                      type="checkbox"
                      checked={phi.hasESOA}
                      onChange={(e) =>
                        setPhi({ ...phi, hasESOA: e.target.checked })
                      }
                      className="h-4 w-4 rounded accent-teal-700"
                    />
                    eSOA verified
                  </label>
                  <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-stone-800">
                    <input
                      type="checkbox"
                      checked={phi.hasClaimSignatureForm}
                      onChange={(e) =>
                        setPhi({
                          ...phi,
                          hasClaimSignatureForm: e.target.checked,
                        })
                      }
                      className="h-4 w-4 rounded accent-teal-700"
                    />
                    Claim Signature Form (CSF) signed
                  </label>
                </div>
              </fieldset>

              <div className="flex flex-wrap items-center justify-end gap-2 border-t border-stone-200 pt-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-12 rounded-xl border border-stone-300 bg-white px-4 py-2 text-xs font-medium text-stone-700 hover:bg-stone-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="min-h-12 rounded-xl bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
                >
                  {isSaving ? "Re-encrypting..." : "Save & re-encrypt"}
                </button>
              </div>
            </form>
          )}
        </>
      )}
    </dialog>
  );
}
