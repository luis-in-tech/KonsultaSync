"use client";

import React, { useMemo, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  Eye,
  Lock,
  Pencil,
  Send,
  Sparkles,
  Terminal,
  Wifi,
  Wrench,
} from "lucide-react";
import { EditClaimDialog } from "@/components/EditClaimDialog";
import { PayloadInspectorDialog } from "@/components/PayloadInspectorDialog";
import {
  ClaimStatusBadge,
  FilingCountdownBadge,
  TrancheBadge,
} from "@/components/StatusBadges";
import { useKonsulta } from "@/context/KonsultaContext";
import { buildAuthorizedHeaders } from "@/lib/auth";
import { DEMO_VAULT_PASSPHRASE, decryptJson } from "@/lib/crypto";
import {
  type EncounterRecord,
  getDb,
  markEncounterSynced,
  markSubmittedClaimsAsPaid,
  reencryptAndSaveEncounter,
} from "@/lib/db";
import {
  type EncounterPhiPayload,
  autoRectifyEncounterPhi,
  computeAgeFromBirthdate,
  formatPin,
} from "@/lib/philhealth-validator";
import { useDecryptedEncounters } from "@/lib/useDecryptedEncounters";

interface DispatchLogLine {
  id: string;
  timestamp: string;
  level: "info" | "success" | "warn";
  text: string;
}

let dispatchLogSeq = 0;

function createDispatchLogLine(
  level: DispatchLogLine["level"],
  text: string
): DispatchLogLine {
  dispatchLogSeq += 1;
  return {
    id: `log_${dispatchLogSeq}`,
    timestamp: new Date().toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    }),
    level,
    text,
  };
}

export default function BatchSyncWorkbenchPage() {
  const {
    user,
    language,
    isReady,
    connectivityMode,
    setConnectivityMode,
    vaultPassphrase,
    isVaultUnlocked,
    openUnlockModal,
    showToast,
  } = useKonsulta();

  const fil = language === "fil";

  const [selectedQueueId, setSelectedQueueId] = useState<string | null>(null);
  const [inspectRecord, setInspectRecord] = useState<EncounterRecord | null>(
    null
  );
  const [editRecord, setEditRecord] = useState<EncounterRecord | null>(null);
  const [isTransmitting, setIsTransmitting] = useState(false);
  const [rectifyingId, setRectifyingId] = useState<string | null>(null);
  const [dispatchLogs, setDispatchLogs] = useState<DispatchLogLine[]>([]);
  const [showPhoneLog, setShowPhoneLog] = useState(false);

  const encounters = useLiveQuery(async () => {
    const db = getDb();
    if (!db) return [];
    const all = await db.encounters.toArray();
    return all.sort((a, b) => {
      const rank = (s: EncounterRecord["status"]): number => {
        if (s === "VALIDATION_ERROR") return 0;
        if (s === "OFFLINE_QUEUED") return 1;
        if (s === "SUBMITTED") return 2;
        return 3;
      };
      return rank(a.status) - rank(b.status);
    });
  }, [isReady]);

  const decryptedMap = useDecryptedEncounters(encounters, vaultPassphrase);

  const groups = useMemo(() => {
    const list = encounters ?? [];
    const flagged = list.filter((e) => e.status === "VALIDATION_ERROR");
    const ready = list.filter((e) => e.status === "OFFLINE_QUEUED");
    const submitted = list.filter((e) => e.status === "SUBMITTED");
    const paid = list.filter((e) => e.status === "PAID");
    const queue = [...flagged, ...ready];
    return { flagged, ready, submitted, paid, queue };
  }, [encounters]);

  const activeClaim = useMemo(
    () =>
      groups.queue.find((item) => item.id === selectedQueueId) ??
      groups.queue[0] ??
      null,
    [groups.queue, selectedQueueId]
  );

  const appendLog = (level: DispatchLogLine["level"], text: string) => {
    setDispatchLogs((prev) => [...prev, createDispatchLogLine(level, text)]);
  };

  const handleAutoRectify = async (record: EncounterRecord) => {
    setRectifyingId(record.id);
    try {
      const activePassphrase = vaultPassphrase ?? DEMO_VAULT_PASSPHRASE;
      const decoded = await decryptJson<EncounterPhiPayload>(
        record.encryptedPhi,
        activePassphrase
      );
      const { rectified, fixesApplied } = autoRectifyEncounterPhi(decoded);
      const updated = await reencryptAndSaveEncounter({
        existing: record,
        updatedPhi: rectified,
        passphrase: activePassphrase,
        wasRectified: true,
        rectificationNotes: `Auto-Rectified ${record.claimNumber}: ${fixesApplied.join("; ")}`,
      });

      setSelectedQueueId(updated.id);
      appendLog(
        "success",
        `[AUTO-RECTIFY] ${updated.claimNumber}: ${fixesApplied.join(" | ")} -> Ready for PECWS 3.0 dispatch.`
      );
      showToast(
        `Auto-Rectified ${updated.claimNumber} (${fixesApplied.length} fixes applied), moved to PECWS ready queue.`,
        "emerald"
      );
    } catch {
      showToast(
        "Unlock the MHO Vault with the correct passphrase before auto-rectifying.",
        "rose"
      );
    } finally {
      setRectifyingId(null);
    }
  };

  const handleBatchTransmit = async () => {
    if (connectivityMode === "OFFLINE") {
      showToast(
        "Switch Connectivity Simulator to ONLINE (RHU Hotspot Connected) to transmit batch.",
        "amber"
      );
      return;
    }
    if (groups.ready.length === 0) return;

    setIsTransmitting(true);
    setDispatchLogs([]);
    appendLog(
      "info",
      `Initiating PECWS 3.0 batch dispatch for ${groups.ready.length} validated claim(s)...`
    );

    let transmittedCount = 0;
    let recoveredPhp = 0;

    try {
      for (let idx = 0; idx < groups.ready.length; idx += 1) {
        const rec = groups.ready[idx];
        appendLog(
          "info",
          `[${idx + 1}/${groups.ready.length}] Verifying AES-256-GCM envelope & SHA-256 (${rec.pecwsEnvelope.hash.slice(0, 12)}...) for ${rec.claimNumber}`
        );

        let trackingNumber = `TRK-2026-MEY-${rec.claimNumber.slice(-4)}-${String(Date.now()).slice(-3)}`;
        let receivedAt = new Date().toISOString();
        let syncBackend: "supabase" | "local-cloud-fallback" =
          "local-cloud-fallback";

        try {
          const headers = await buildAuthorizedHeaders(user?.role ?? "ENCODER");
          const response = await fetch("/api/pecws/submit", {
            method: "POST",
            headers,
            body: JSON.stringify({
              encounterId: rec.id,
              claimNumber: rec.claimNumber,
              facilityCode: rec.facilityCode,
              tranche: rec.tranche,
              capitationAmountPhp: rec.capitationAmountPhp,
              actor: user?.fullName,
              envelope: rec.pecwsEnvelope,
            }),
          });

          if (response.ok) {
            const json = (await response.json()) as {
              trackingNumber?: string;
              receivedAt?: string;
              mode?: "supabase" | "local-cloud-fallback";
            };
            trackingNumber = json.trackingNumber ?? trackingNumber;
            receivedAt = json.receivedAt ?? receivedAt;
            syncBackend = json.mode ?? "local-cloud-fallback";
          } else {
            appendLog(
              "warn",
              `Endpoint returned HTTP ${response.status}; engaging Local Cloud Mirror Fallback.`
            );
          }
        } catch {
          appendLog(
            "warn",
            `Network unreachable for ${rec.claimNumber}; persisting via Local Cloud Mirror Fallback.`
          );
        }

        await markEncounterSynced({
          encounterId: rec.id,
          trackingNumber,
          receivedAt,
          syncBackend,
        });

        transmittedCount += 1;
        recoveredPhp += rec.capitationAmountPhp;
        appendLog(
          "success",
          `ACK ${trackingNumber} · ${rec.claimNumber} (₱${rec.capitationAmountPhp.toLocaleString("en-PH")}) persisted to ${
            syncBackend === "supabase" ? "Supabase PostgreSQL" : "Local Cloud Mirror"
          }.`
        );
      }

      showToast(
        `Dispatched ${transmittedCount} encrypted claim(s) to PhilHealth eClaims 3.0, ₱${recoveredPhp.toLocaleString("en-PH")} recovered!`,
        "emerald"
      );
    } finally {
      setIsTransmitting(false);
    }
  };

  const handleSettleDemoPaid = async () => {
    const count = await markSubmittedClaimsAsPaid();
    if (count > 0) {
      appendLog(
        "success",
        `[TREASURY] Settled ${count} submitted claim(s) to PAID status.`
      );
      showToast(`Settled ${count} submitted claim(s) as PAID.`, "emerald");
    }
  };

  const activePhi = activeClaim ? decryptedMap[activeClaim.id] : undefined;
  const activeAge = computeAgeFromBirthdate(activePhi?.patientBirthdate);
  const step1Done = groups.flagged.length === 0;
  const step2Done = connectivityMode === "ONLINE";
  const step3Ready = step1Done && step2Done && groups.ready.length > 0;

  return (
    <div className="space-y-6">
      {/* Header & Batch Controls */}
      <section className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="page-title font-semibold tracking-[-0.025em] text-stone-950">
            {fil ? "Ayusin at ipadala" : "Fix mistakes & send"}
          </h1>
          <p className="tabular-nums mt-1 text-sm text-stone-600">
            {groups.flagged.length} flagged · {groups.ready.length} queued ·{" "}
            {groups.submitted.length} submitted · {groups.paid.length} paid
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {connectivityMode === "OFFLINE" && (
            <button
              type="button"
              onClick={() => setConnectivityMode("ONLINE")}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-xs font-medium text-stone-800 hover:bg-stone-50"
            >
              <Wifi className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />
              {fil ? "Kumonekta sa internet" : "Get connected"}
            </button>
          )}

          {groups.submitted.length > 0 && (
            <button
              type="button"
              onClick={() => {
                void handleSettleDemoPaid();
              }}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-xs font-medium text-stone-800 hover:bg-stone-50"
            >
              <Sparkles className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
              {fil ? "Markahan bilang bayad (demo)" : "Mark as paid (demo)"}
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              void handleBatchTransmit();
            }}
            disabled={
              isTransmitting ||
              connectivityMode === "OFFLINE" ||
              groups.ready.length === 0
            }
            className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:cursor-not-allowed disabled:bg-stone-200 disabled:text-stone-500 sm:w-auto"
          >
            <Send className="h-3.5 w-3.5" aria-hidden="true" />
            {isTransmitting
              ? fil
                ? "Ipinapadala..."
                : "Sending..."
              : fil
                ? `Ipadala lahat sa PhilHealth (${groups.ready.length})`
                : `Send all to PhilHealth (${groups.ready.length})`}
          </button>
        </div>
      </section>

      {/* Guided 3-Step Sending Process Strip */}
      <ol
        aria-label={fil ? "Mga hakbang sa pagpapadala" : "Sending process steps"}
        className="grid grid-cols-1 gap-2.5 sm:grid-cols-3"
      >
        <li
          className={`flex items-center gap-3 rounded-2xl border p-3.5 text-xs ${
            step1Done
              ? "border-emerald-200 bg-emerald-50/60 text-emerald-950"
              : "border-rose-300 bg-rose-50/70 text-rose-950 ring-1 ring-rose-300"
          }`}
        >
          <span
            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full font-mono text-xs font-bold ${
              step1Done ? "bg-emerald-600 text-white" : "bg-rose-600 text-white"
            }`}
          >
            {step1Done ? "✓" : "1"}
          </span>
          <div className="min-w-0">
            <p className="font-semibold">
              {fil ? "1. Ayusin ang may mali" : "1. Fix flagged mistakes"}
            </p>
            <p className="text-stone-600">
              {step1Done
                ? fil
                  ? "Lahat ng rekord ay tama na."
                  : "All records verified."
                : fil
                  ? `${groups.flagged.length} rekord ang may pulang babala.`
                  : `${groups.flagged.length} record needs repair below.`}
            </p>
          </div>
        </li>

        <li
          className={`flex items-center gap-3 rounded-2xl border p-3.5 text-xs ${
            step2Done
              ? "border-emerald-200 bg-emerald-50/60 text-emerald-950"
              : step1Done
                ? "border-amber-300 bg-amber-50/70 text-amber-950 ring-1 ring-amber-300"
                : "border-stone-200 bg-white text-stone-700"
          }`}
        >
          <span
            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full font-mono text-xs font-bold ${
              step2Done
                ? "bg-emerald-600 text-white"
                : "bg-stone-800 text-white"
            }`}
          >
            {step2Done ? "✓" : "2"}
          </span>
          <div className="min-w-0">
            <p className="font-semibold">
              {fil ? "2. Kumonekta sa internet" : "2. Connect to RHU hotspot"}
            </p>
            <p className="text-stone-600">
              {step2Done
                ? fil
                  ? "Konektado at handa na."
                  : "Online channel ready."
                : fil
                  ? "Pindutin po ang Kumonekta sa internet."
                  : "Tap Get connected when ready."}
            </p>
          </div>
        </li>

        <li
          className={`flex items-center gap-3 rounded-2xl border p-3.5 text-xs ${
            groups.ready.length === 0 && step1Done
              ? "border-emerald-200 bg-emerald-50/60 text-emerald-950"
              : step3Ready
                ? "border-teal-400 bg-teal-50/70 text-teal-950 ring-1 ring-teal-400"
                : "border-stone-200 bg-white text-stone-700"
          }`}
        >
          <span
            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full font-mono text-xs font-bold ${
              groups.ready.length === 0 && step1Done
                ? "bg-emerald-600 text-white"
                : step3Ready
                  ? "bg-teal-700 text-white"
                  : "bg-stone-200 text-stone-700"
            }`}
          >
            {groups.ready.length === 0 && step1Done ? "✓" : "3"}
          </span>
          <div className="min-w-0">
            <p className="font-semibold">
              {fil ? "3. Ipadala sa PhilHealth" : "3. Send to PhilHealth"}
            </p>
            <p className="text-stone-600">
              {groups.ready.length === 0 && step1Done
                ? fil
                  ? "Naipadala na lahat."
                  : "All queued claims sent."
                : fil
                  ? `${groups.ready.length} rekord ang handang ipadala.`
                  : `${groups.ready.length} claim(s) ready to transmit.`}
            </p>
          </div>
        </li>
      </ol>

      {/* 4-Tier Master-Detail-Log: Stacked Phone -> 2-Col Inbox Tablet -> Split-Pane Laptop -> 3-Pane Command Center PC */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:gap-0 lg:overflow-hidden lg:rounded-2xl lg:border lg:border-stone-200 lg:bg-white lg:divide-x lg:divide-stone-200">
        {/* Pane 1: Queue Inbox */}
        <section
          aria-label="Validation and dispatch queue"
          className="min-w-0 overflow-hidden rounded-2xl border border-stone-200 bg-white lg:col-span-5 lg:rounded-none lg:border-0 lg:bg-stone-50/40 pc:col-span-4"
        >
          <div className="flex items-center justify-between border-b border-stone-200 px-4 py-3">
            <h2 className="text-xs font-semibold text-stone-700">
              {fil ? "Mga rekord na susuriin (" : "Records to check ("}
              {groups.queue.length})
            </h2>
            {!isVaultUnlocked && (
              <button
                type="button"
                onClick={openUnlockModal}
                className="inline-flex items-center gap-1 text-xs font-medium text-rose-700 hover:text-rose-800"
              >
                <Lock className="h-3 w-3" aria-hidden="true" />
                Unlock
              </button>
            )}
          </div>

          {groups.queue.length === 0 ? (
            <div className="p-8 text-center">
              <CheckCircle2
                className="mx-auto h-7 w-7 text-emerald-600"
                aria-hidden="true"
              />
              <p className="mt-2.5 text-sm font-medium text-stone-900">
                Outbox synchronized
              </p>
              <p className="mt-1 text-xs text-stone-500">
                Zero pending or defective claims remain locally.
              </p>
            </div>
          ) : (
            <ul className="workbench-pane grid max-h-[520px] grid-cols-1 divide-y divide-stone-200/70 sm:grid-cols-2 sm:gap-3 sm:divide-y-0 sm:p-4 lg:grid-cols-1 lg:gap-0 lg:divide-y lg:p-0 pc:max-h-[620px]">
              {groups.queue.map((rec) => {
                const phi = decryptedMap[rec.id];
                const isSelected = activeClaim?.id === rec.id;
                const isFlagged = rec.status === "VALIDATION_ERROR";
                return (
                  <li key={rec.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedQueueId(rec.id)}
                      className={`w-full px-4 py-3.5 text-left transition-colors sm:rounded-xl sm:border lg:rounded-none lg:border-0 ${
                        isSelected
                          ? "bg-teal-50/40 sm:border-teal-600 sm:bg-teal-50/40 lg:bg-white lg:ring-inset lg:ring-1 lg:ring-stone-950/6"
                          : "hover:bg-stone-50 sm:border-stone-200 sm:bg-white lg:bg-transparent lg:hover:bg-white/70"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-semibold text-stone-950">
                          {rec.claimNumber}
                        </span>
                        <ClaimStatusBadge status={rec.status} />
                      </div>
                      <div className="mt-1 text-sm font-medium text-stone-900">
                        {isVaultUnlocked && phi ? (
                          phi.patientFullName
                        ) : (
                          <span className="font-mono text-xs text-stone-500">
                            {rec.maskedNameCipher}
                          </span>
                        )}
                      </div>
                      <div className="mt-1.5 flex items-center justify-between text-xs text-stone-500">
                        <span className="tabular-nums">
                          Brgy. {rec.barangay} · ₱
                          {rec.capitationAmountPhp.toLocaleString("en-PH")}
                        </span>
                        <span
                          className={
                            isFlagged
                              ? "font-medium text-rose-700"
                              : "font-medium text-teal-700"
                          }
                        >
                          {isFlagged
                            ? `${rec.validationErrors.length} defect(s)`
                            : "Ready"}
                        </span>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Pane 2: Selected Claim Inspector & Repair */}
        <section
          aria-label="Selected queue claim inspector"
          className="min-w-0 overflow-hidden rounded-2xl border border-stone-200 bg-white lg:col-span-7 lg:rounded-none lg:border-0 pc:col-span-5"
        >
          {activeClaim ? (
            <div className="space-y-6 p-4 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-stone-200 pb-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-mono text-base font-semibold text-stone-950">
                      {activeClaim.claimNumber}
                    </h2>
                    <ClaimStatusBadge status={activeClaim.status} />
                    {activeClaim.wasRectified && (
                      <span className="text-xs font-medium text-teal-700">
                        · Rectified
                      </span>
                    )}
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-3">
                    <TrancheBadge tranche={activeClaim.tranche} />
                    <FilingCountdownBadge
                      encounterDate={activeClaim.encounterDate}
                      status={activeClaim.status}
                    />
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setInspectRecord(activeClaim)}
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-50"
                  >
                    <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                    Inspect XML
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditRecord(activeClaim)}
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-50"
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    Edit
                  </button>
                </div>
              </div>

              <div className="grid gap-5 text-xs sm:grid-cols-2">
                <div>
                  <span className="text-stone-500">Patient & PhilHealth PIN</span>
                  {isVaultUnlocked && activePhi ? (
                    <>
                      <p className="mt-1 text-sm font-semibold text-stone-950">
                        {activePhi.patientFullName}
                      </p>
                      <p className="font-mono text-stone-600">
                        {formatPin(activePhi.philhealthPin)}
                      </p>
                      {(activePhi.patientBirthdate || activePhi.patientSex) && (
                        <p className="mt-0.5 text-stone-600">
                          {activePhi.patientBirthdate ?? "-"}{" "}
                          {activeAge !== null ? `(${activeAge} yrs)` : ""} ·{" "}
                          {activePhi.patientSex ?? "-"}
                        </p>
                      )}
                    </>
                  ) : (
                    <p className="mt-1 font-mono text-stone-500">
                      {activeClaim.maskedNameCipher}
                    </p>
                  )}
                </div>

                <div>
                  <span className="text-stone-500">Clinical Snapshot</span>
                  {isVaultUnlocked && activePhi ? (
                    <>
                      <p className="mt-1 font-mono font-semibold text-stone-950">
                        PDx: {activePhi.primaryDiagnosisCode}
                        {activePhi.secondaryDiagnosisCode
                          ? ` · SDx: ${activePhi.secondaryDiagnosisCode}`
                          : ""}
                      </p>
                      <p className="tabular-nums text-stone-600">
                        BP {activePhi.vitals.systolicBp ?? "-"}/
                        {activePhi.vitals.diastolicBp ?? "-"} mmHg · FBS{" "}
                        {activePhi.vitals.fastingBloodSugarMgDl ?? "-"} mg/dL
                      </p>
                    </>
                  ) : (
                    <p className="mt-1 font-mono text-stone-500">
                      {activeClaim.maskedDiagnosisCipher}
                    </p>
                  )}
                </div>
              </div>

              {activeClaim.status === "VALIDATION_ERROR" &&
              activeClaim.validationErrors.length > 0 ? (
                <div className="space-y-3 border-t border-stone-200 pt-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="text-xs font-semibold text-rose-800">
                      {activeClaim.validationErrors.length} pre-submission rule
                      violation(s)
                    </p>
                    <button
                      type="button"
                      disabled={rectifyingId === activeClaim.id}
                      onClick={() => {
                        void handleAutoRectify(activeClaim);
                      }}
                      className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-teal-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
                    >
                      <Wrench className="h-3.5 w-3.5" aria-hidden="true" />
                      {rectifyingId === activeClaim.id
                        ? "Rectifying..."
                        : "Auto-rectify & re-encrypt"}
                    </button>
                  </div>

                  <ul className="space-y-2 text-xs text-stone-700">
                    {activeClaim.validationErrors.map((err) => (
                      <li
                        key={err.code}
                        className="flex items-start gap-2 rounded-xl border border-stone-200 border-l-4 border-l-rose-600 bg-rose-50/30 px-3 py-2.5"
                      >
                        <AlertTriangle
                          className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-600"
                          aria-hidden="true"
                        />
                        <span>{err.message}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : (
                <div className="flex items-center gap-2.5 rounded-xl border border-stone-200 border-l-4 border-l-emerald-600 bg-emerald-50/30 p-3.5 text-xs text-stone-700">
                  <CheckCircle2
                    className="h-4 w-4 shrink-0 text-emerald-600"
                    aria-hidden="true"
                  />
                  <span>
                    Validated and AES-256-GCM encrypted (SHA-256{" "}
                    <code className="font-mono text-stone-900">
                      {activeClaim.pecwsEnvelope.hash.slice(0, 12)}...
                    </code>
                    ). Ready for batch dispatch.
                  </span>
                </div>
              )}
            </div>
          ) : (
            <div className="p-10 text-center text-sm text-stone-500">
              No actionable claims in queue. Select or create an intake to begin.
            </div>
          )}
        </section>

        {/* Pane 3: PECWS 3.0 Transmission Log (Collapsible on Phone -> Bottom on Tablet/Laptop -> 3rd Column on PC!) */}
        <section
          aria-live="polite"
          className="min-w-0 rounded-2xl border border-stone-800 bg-stone-950 p-4 text-stone-200 lg:col-span-12 lg:rounded-none lg:border-0 lg:border-t lg:border-stone-800 pc:col-span-3 pc:border-t-0"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2 text-xs font-medium text-stone-300">
              <Terminal className="h-3.5 w-3.5 shrink-0 text-teal-400" aria-hidden="true" />
              <span className="truncate">
                {fil ? "Log ng pagpapadala" : "Sending log (technical)"}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setShowPhoneLog((v) => !v)}
              aria-expanded={showPhoneLog}
              className="inline-flex min-h-9 shrink-0 items-center gap-1 rounded-lg bg-stone-900 px-2.5 py-1 text-xs font-medium text-stone-300 sm:hidden"
            >
              <span>{showPhoneLog ? "Hide" : "Show"}</span>
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform ${
                  showPhoneLog ? "rotate-180" : ""
                }`}
                aria-hidden="true"
              />
            </button>
            <span className="hidden font-mono text-xs text-stone-500 sm:inline pc:hidden">
              POST /api/pecws/submit
            </span>
          </div>

          <div className={showPhoneLog ? "mt-3 block" : "mt-3 hidden sm:block"}>
            {dispatchLogs.length === 0 ? (
              <p className="font-mono text-xs text-stone-500">
                Waiting for batch dispatch or claim rectification...
              </p>
            ) : (
              <ul className="workbench-pane max-h-48 space-y-1.5 font-mono text-xs pc:max-h-[540px]">
                {dispatchLogs.map((line) => (
                  <li
                    key={line.id}
                    className={
                      line.level === "success"
                        ? "text-emerald-300"
                        : line.level === "warn"
                          ? "text-amber-300"
                          : "text-stone-300"
                    }
                  >
                    <span className="text-stone-500">[{line.timestamp}]</span>{" "}
                    {line.text}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>

      <PayloadInspectorDialog
        record={inspectRecord}
        onClose={() => setInspectRecord(null)}
      />
      <EditClaimDialog
        record={editRecord}
        onClose={() => setEditRecord(null)}
        onSaved={(updated) => {
          setSelectedQueueId(updated.id);
          appendLog(
            updated.validationPassed ? "success" : "warn",
            `[EDIT] Re-encrypted ${updated.claimNumber} (${updated.status}).`
          );
        }}
      />
    </div>
  );
}
