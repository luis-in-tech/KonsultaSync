"use client";

import React, { useEffect, useRef, useState } from "react";
import { Download } from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

interface NavigatorWithInstall extends Navigator {
  install?: () => Promise<void>;
}

export function PwaManager() {
  useEffect(() => {
    if (
      typeof window === "undefined" ||
      typeof navigator === "undefined" ||
      !("serviceWorker" in navigator)
    ) {
      return;
    }

    const registerSw = async () => {
      try {
        await navigator.serviceWorker.register("/sw.js", { scope: "/" });
      } catch {
        // Ignore service worker registration errors in restricted contexts
      }
    };

    if (document.readyState === "complete") {
      void registerSw();
    } else {
      window.addEventListener("load", () => void registerSw(), { once: true });
    }
  }, []);

  return null;
}

export function InstallAppButton({ className = "" }: { className?: string }) {
  const [canInstall, setCanInstall] = useState(false);
  const [isInstalling, setIsInstalling] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const deferredPromptRef = useRef<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const navWithInstall = navigator as NavigatorWithInstall;
    if (typeof navWithInstall.install === "function") {
      queueMicrotask(() => setCanInstall(true));
    }

    const handleBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      deferredPromptRef.current = event as BeforeInstallPromptEvent;
      setCanInstall(true);
    };

    const handleAppInstalled = () => {
      deferredPromptRef.current = null;
      setCanInstall(false);
      setStatusMessage("App installed.");
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleAppInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  const handleInstall = async () => {
    if (isInstalling) return;
    setIsInstalling(true);
    try {
      const navWithInstall = navigator as NavigatorWithInstall;
      if (typeof navWithInstall.install === "function") {
        await navWithInstall.install();
        setCanInstall(false);
        setStatusMessage("The app was installed or opened.");
        return;
      }

      const promptEvent = deferredPromptRef.current;
      if (promptEvent) {
        deferredPromptRef.current = null;
        await promptEvent.prompt();
        const { outcome } = await promptEvent.userChoice;
        if (outcome === "accepted") {
          setCanInstall(false);
          setStatusMessage("App installed for offline use.");
        } else {
          setStatusMessage("Installation canceled.");
        }
      }
    } catch (err: unknown) {
      const name = err instanceof Error ? err.name : "";
      setStatusMessage(
        name === "AbortError"
          ? "Installation was canceled."
          : "Installation could not start."
      );
    } finally {
      setIsInstalling(false);
    }
  };

  return (
    <div hidden={!canInstall} className={className}>
      <button
        type="button"
        aria-disabled={isInstalling ? "true" : undefined}
        onClick={() => void handleInstall()}
        className="flex min-h-10 w-full items-center justify-center gap-2 rounded-xl border border-teal-200 bg-teal-50/70 px-3 py-1.5 text-xs font-semibold text-teal-800 hover:bg-teal-100/70"
      >
        <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span className="truncate">Install offline app</span>
      </button>
      {statusMessage && (
        <p role="status" className="mt-1 text-center text-[11px] text-stone-500">
          {statusMessage}
        </p>
      )}
    </div>
  );
}
