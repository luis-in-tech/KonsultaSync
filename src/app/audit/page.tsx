"use client";

import React, { useMemo, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Eye, Search } from "lucide-react";
import { PayloadInspectorDialog } from "@/components/PayloadInspectorDialog";
import { useKonsulta } from "@/context/KonsultaContext";
import { type EncounterRecord, getDb } from "@/lib/db";

export default function SecurityAuditPage() {
  const { isReady, isVaultUnlocked } = useKonsulta();
  const [logSearch, setLogSearch] = useState("");
  const [selectedRecord, setSelectedRecord] = useState<EncounterRecord | null>(
    null
  );

  const auditLogs = useLiveQuery(async () => {
    const db = getDb();
    if (!db) return [];
    const logs = await db.auditLogs.toArray();
    return logs.sort(
      (a, b) =>
        new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    );
  }, [isReady]);

  const cloudClaims = useLiveQuery(async () => {
    const db = getDb();
    if (!db) return [];
    const items = await db.mockCloudClaims.toArray();
    return items.sort(
      (a, b) =>
        new Date(b.receivedAt).getTime() - new Date(a.receivedAt).getTime()
    );
  }, [isReady]);

  const encounters = useLiveQuery(async () => {
    const db = getDb();
    if (!db) return [];
    return db.encounters.toArray();
  }, [isReady]);

  const filteredLogs = useMemo(() => {
    const list = auditLogs ?? [];
    const q = logSearch.trim().toLowerCase();
    if (!q) return list;
    return list.filter((item) =>
      [item.action, item.claimNumber ?? "", item.actor, item.details].some((s) =>
        s.toLowerCase().includes(q)
      )
    );
  }, [auditLogs, logSearch]);

  const handleInspectByClaimNumber = (claimNumber: string) => {
    const match = (encounters ?? []).find((e) => e.claimNumber === claimNumber);
    if (match) setSelectedRecord(match);
  };

  return (
    <div className="space-y-6">
      <section>
        <h1 className="page-title font-semibold tracking-[-0.025em] text-stone-950">
          Security & audit trail
        </h1>
        <p className="mt-1 text-sm text-stone-600">
          RA 10173 client-side encryption posture, synced ciphertext envelopes,
          and local audit ledger.
        </p>
      </section>

      {/* 4-Tier Clean Compliance Posture Grid: 1-col Phone -> 2x2 Tablet -> 4-col Laptop/PC */}
      <section
        aria-label="Cryptographic compliance posture"
        className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4"
      >
        <div className="rounded-2xl border border-stone-200 bg-white p-4 sm:p-5">
          <p className="text-xs font-medium text-stone-500">Payload cipher</p>
          <p className="mt-1.5 font-mono text-lg font-semibold text-stone-950">
            AES-256-GCM
          </p>
          <p className="mt-1 text-xs text-stone-500">
            Zero plaintext PHI stored or transmitted
          </p>
        </div>

        <div className="rounded-2xl border border-stone-200 bg-white p-4 sm:p-5">
          <p className="text-xs font-medium text-stone-500">Key derivation</p>
          <p className="mt-1.5 font-mono text-lg font-semibold text-stone-950">
            PBKDF2 · 100k
          </p>
          <p className="mt-1 text-xs text-stone-500">
            SHA-256 with per-claim 16-byte salt
          </p>
        </div>

        <div className="rounded-2xl border border-stone-200 bg-white p-4 sm:p-5">
          <p className="text-xs font-medium text-stone-500">MHO Vault state</p>
          <p
            className={`mt-1.5 text-lg font-semibold ${
              isVaultUnlocked ? "text-teal-700" : "text-rose-700"
            }`}
          >
            {isVaultUnlocked ? "Unlocked" : "Locked"}
          </p>
          <p className="mt-1 text-xs text-stone-500">
            Philippine DPA (RA 10173) compliant
          </p>
        </div>

        <div className="rounded-2xl border border-stone-200 bg-white p-4 sm:p-5">
          <p className="text-xs font-medium text-stone-500">
            Cloud mirror envelopes
          </p>
          <p className="tabular-nums mt-1.5 font-mono text-lg font-semibold text-stone-950">
            {(cloudClaims ?? []).length} synced
          </p>
          <p className="mt-1 text-xs text-stone-500">
            Encrypted PECWS 3.0 XML envelopes
          </p>
        </div>
      </section>

      {/* Envelopes + Audit Timeline: Stacked Phone/Tablet -> 5/7 Split Laptop/PC */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:gap-0 lg:overflow-hidden lg:rounded-2xl lg:border lg:border-stone-200 lg:bg-white lg:divide-x lg:divide-stone-200">
        <section className="min-w-0 overflow-hidden rounded-2xl border border-stone-200 bg-white lg:col-span-5 lg:rounded-none lg:border-0">
          <div className="border-b border-stone-200 px-4 py-4 sm:px-5">
            <h2 className="text-sm font-semibold text-stone-950">
              Synced cloud mirror envelopes
            </h2>
            <p className="mt-0.5 text-xs text-stone-500">
              Server persists only encrypted blobs and SHA-256 digests.
            </p>
          </div>
          <div className="divide-y divide-stone-100">
            {(cloudClaims ?? []).length === 0 ? (
              <p className="p-8 text-center text-xs text-stone-500">
                No envelopes synced yet.
              </p>
            ) : (
              (cloudClaims ?? []).map((item) => (
                <div
                  key={item.claimNumber}
                  className="flex flex-wrap items-center justify-between gap-2.5 px-4 py-3.5 sm:px-5"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-stone-950">
                        {item.claimNumber}
                      </span>
                      <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-800">
                        {item.status}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate font-mono text-xs text-stone-500">
                      {item.trackingNumber} · {item.envelope.hash.slice(0, 14)}...
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleInspectByClaimNumber(item.claimNumber)}
                    className="inline-flex min-h-10 shrink-0 items-center gap-1 rounded-xl border border-stone-300 bg-white px-2.5 py-1 text-xs font-medium text-stone-700 hover:bg-stone-50"
                  >
                    <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                    Envelope
                  </button>
                </div>
              ))
            )}
          </div>
        </section>

        <section className="min-w-0 overflow-hidden rounded-2xl border border-stone-200 bg-white lg:col-span-7 lg:rounded-none lg:border-0">
          <div className="flex flex-col gap-3 border-b border-stone-200 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
            <div>
              <h2 className="text-sm font-semibold text-stone-950">
                Audit timeline ({filteredLogs.length})
              </h2>
              <p className="mt-0.5 text-xs text-stone-500">
                Local encryption, validation, and sync trace.
              </p>
            </div>
            <search>
              <label htmlFor="audit-search" className="visually-hidden">
                Filter audit logs
              </label>
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-stone-400"
                  aria-hidden="true"
                />
                <input
                  id="audit-search"
                  type="search"
                  value={logSearch}
                  onChange={(e) => setLogSearch(e.target.value)}
                  placeholder="Filter actions..."
                  className="min-h-11 w-full rounded-xl border border-stone-300 bg-white pl-8 pr-3 text-xs text-stone-950 focus:border-teal-700 focus:outline-none sm:w-56"
                />
              </div>
            </search>
          </div>

          <ul className="workbench-pane max-h-[420px] divide-y divide-stone-100 pc:max-h-[560px]">
            {filteredLogs.map((log) => (
              <li key={log.id} className="px-4 py-3.5 text-xs sm:px-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-mono font-semibold text-stone-900">
                      {log.action}
                    </span>
                    {log.claimNumber && (
                      <span className="font-mono text-stone-500">
                        · {log.claimNumber}
                      </span>
                    )}
                  </div>
                  <span className="tabular-nums font-mono text-xs text-stone-400">
                    {new Date(log.timestamp).toLocaleString([], {
                      month: "short",
                      day: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                </div>
                <p className="mt-1 text-stone-600">{log.details}</p>
                <p className="mt-0.5 text-xs text-stone-400">{log.actor}</p>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <PayloadInspectorDialog
        record={selectedRecord}
        onClose={() => setSelectedRecord(null)}
      />
    </div>
  );
}
