"use client";

import React from "react";
import { AlertTriangle, Check, Clock, Send, ShieldAlert, WifiOff } from "lucide-react";
import { useKonsulta } from "@/context/KonsultaContext";
import {
  type ClaimStatus,
  type ClaimTranche,
  TRANCHE_1_AMOUNT_PHP,
  TRANCHE_2_AMOUNT_PHP,
  getFilingWindowStatus,
} from "@/lib/philhealth-validator";

export function ClaimStatusBadge({ status }: { status: ClaimStatus }) {
  const { language } = useKonsulta();
  const fil = language === "fil";

  switch (status) {
    case "PAID":
      return (
        <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-900">
          <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {fil ? "Nabayaran" : "Paid"}
        </span>
      );
    case "SUBMITTED":
      return (
        <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-sky-100 px-2.5 py-0.5 text-xs font-semibold text-sky-900">
          <Send className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {fil ? "Naipadala" : "Sent"}
        </span>
      );
    case "OFFLINE_QUEUED":
      return (
        <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-900">
          <WifiOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {fil ? "Nakapila" : "Queued"}
        </span>
      );
    case "VALIDATION_ERROR":
      return (
        <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-semibold text-rose-900">
          <ShieldAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {fil ? "May mali" : "Needs fix"}
        </span>
      );
  }
}

export function TrancheBadge({ tranche }: { tranche: ClaimTranche }) {
  const { language } = useKonsulta();
  const fil = language === "fil";
  const isT1 = tranche === "TRANCHE_1";
  return (
    <span className="tabular-nums inline-flex shrink-0 items-baseline gap-1 whitespace-nowrap text-xs">
      <span className="font-semibold text-stone-900">
        ₱
        {(isT1 ? TRANCHE_1_AMOUNT_PHP : TRANCHE_2_AMOUNT_PHP).toLocaleString(
          "en-PH"
        )}
      </span>
      <span className="text-stone-500">
        {isT1
          ? fil
            ? "unang check-up"
            : "FPE"
          : "follow-up"}
      </span>
    </span>
  );
}

export function FilingCountdownBadge({
  encounterDate,
  status,
}: {
  encounterDate: string;
  status: ClaimStatus;
}) {
  const { language } = useKonsulta();
  const fil = language === "fil";

  if (status === "PAID" || status === "SUBMITTED") {
    return (
      <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-xs text-stone-600">
        <Check className="h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
        {fil ? "Tapos na" : "Done"}
      </span>
    );
  }

  const windowStatus = getFilingWindowStatus(encounterDate);
  const isUrgent =
    windowStatus.urgency === "CRITICAL" || windowStatus.urgency === "EXPIRED";
  const label =
    windowStatus.urgency === "EXPIRED"
      ? fil
        ? "Lumipas na"
        : "Expired"
      : fil
        ? `${windowStatus.daysRemaining} araw pa`
        : `${windowStatus.daysRemaining}d left`;

  return (
    <span
      className={`tabular-nums inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-xs ${
        isUrgent
          ? "font-semibold text-rose-700"
          : windowStatus.urgency === "WARNING"
            ? "font-semibold text-amber-700"
            : "text-stone-600"
      }`}
    >
      {isUrgent ? (
        <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-rose-600" aria-hidden="true" />
      ) : (
        <Clock className="h-3.5 w-3.5 shrink-0 text-stone-400" aria-hidden="true" />
      )}
      {label}
    </span>
  );
}
