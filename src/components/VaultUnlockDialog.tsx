"use client";

import React, { useId, useRef, useState } from "react";
import { Eye, EyeOff, KeyRound, Lock, ShieldCheck, X } from "lucide-react";
import { useKonsulta } from "@/context/KonsultaContext";
import { isDemoModeEnabled } from "@/lib/auth";
import { DEMO_VAULT_PASSPHRASE } from "@/lib/crypto";
import { useDialogModal } from "@/lib/useDialogModal";

export function VaultUnlockDialog() {
  const { isUnlockModalOpen, closeUnlockModal, unlockVault } = useKonsulta();
  const demoEnabled = isDemoModeEnabled();
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const headingId = useId();
  const helpId = useId();
  const errorId = useId();

  const [passphrase, setPassphrase] = useState("");
  const [showPassphrase, setShowPassphrase] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);

  const handleClose = () => {
    setErrorMessage(null);
    setPassphrase("");
    setShowPassphrase(false);
    closeUnlockModal();
  };

  useDialogModal({
    dialogRef,
    isOpen: isUnlockModalOpen,
    onClose: handleClose,
  });

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMessage(null);
    setIsVerifying(true);
    try {
      const result = await unlockVault(passphrase);
      if (!result.ok) {
        setErrorMessage(result.error ?? "Invalid passphrase.");
        inputRef.current?.focus();
      } else {
        setPassphrase("");
        setShowPassphrase(false);
      }
    } finally {
      setIsVerifying(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      closedby="any"
      aria-labelledby={headingId}
      className="max-w-md"
    >
      <div className="flex items-center justify-between gap-3 border-b border-stone-200 bg-white px-4 py-3.5 sm:px-6 sm:py-4">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-stone-100 text-stone-700">
            <Lock className="h-4 w-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2 id={headingId} className="truncate text-sm font-semibold text-stone-950">
              Unlock MHO Encryption Vault
            </h2>
            <p className="truncate text-xs text-stone-500">
              Client-side AES-256-GCM key derivation
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleClose}
          aria-label="Close vault dialog"
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-stone-500 hover:bg-stone-100 hover:text-stone-950"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="workbench-pane flex-1 space-y-4 p-4 sm:p-6">
        <div className="flex items-start gap-2.5 rounded-xl border border-stone-200 bg-stone-50 p-3 text-xs text-stone-700">
          <ShieldCheck
            className="mt-0.5 h-4 w-4 shrink-0 text-teal-700"
            aria-hidden="true"
          />
          <p>
            PHI is decrypted exclusively inside your browser. Cloud storage
            observes only zero-knowledge AES-256-GCM ciphertext.
          </p>
        </div>

        <div>
          <label
            htmlFor="mho-passphrase-input"
            className="mb-1.5 block text-xs font-medium text-stone-800"
          >
            Municipal Health Officer passphrase{" "}
            <span aria-hidden="true" className="text-rose-600">
              *
            </span>
          </label>
          <div className="relative flex items-center">
            <input
              ref={inputRef}
              id="mho-passphrase-input"
              name="passphrase"
              type={showPassphrase ? "text" : "password"}
              autoComplete="current-password"
              autoFocus
              required
              value={passphrase}
              onChange={(e) => {
                setPassphrase(e.target.value);
                if (errorMessage) setErrorMessage(null);
              }}
              aria-invalid={errorMessage ? "true" : undefined}
              aria-describedby={errorMessage ? `${helpId} ${errorId}` : helpId}
              placeholder="Enter MHO Vault passphrase"
              className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2.5 pr-11 text-sm text-stone-950 focus:border-teal-700 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setShowPassphrase((v) => !v)}
              aria-pressed={showPassphrase}
              aria-label={showPassphrase ? "Hide passphrase" : "Show passphrase"}
              className="absolute right-2 inline-flex h-8 w-8 items-center justify-center rounded-lg text-stone-500 hover:bg-stone-100 hover:text-stone-950"
            >
              {showPassphrase ? (
                <EyeOff className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Eye className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
          {demoEnabled ? (
            <p id={helpId} className="mt-1.5 text-xs text-stone-500">
              Demo key:{" "}
              <code className="rounded bg-stone-100 px-1.5 py-0.5 font-mono text-stone-800">
                {DEMO_VAULT_PASSPHRASE}
              </code>
            </p>
          ) : (
            <p id={helpId} className="mt-1.5 text-xs text-stone-500">
              Contact your Municipal Health Officer for your facility key.
            </p>
          )}
        </div>

        {errorMessage && (
          <div
            id={errorId}
            role="alert"
            className="rounded-xl border-l-2 border-l-rose-600 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800"
          >
            {errorMessage}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
          {demoEnabled ? (
            <button
              type="button"
              onClick={() => {
                setPassphrase(DEMO_VAULT_PASSPHRASE);
                setErrorMessage(null);
              }}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-50"
            >
              <KeyRound className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
              Use demo key
            </button>
          ) : (
            <span />
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleClose}
              className="min-h-11 rounded-xl border border-stone-300 bg-white px-3.5 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isVerifying}
              className="min-h-11 rounded-xl bg-teal-700 px-4 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
            >
              {isVerifying ? "Verifying..." : "Unlock"}
            </button>
          </div>
        </div>
      </form>
    </dialog>
  );
}
