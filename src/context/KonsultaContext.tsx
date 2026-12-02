"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  type AuthSession,
  ROLE_META,
  type RegisterAccountInput,
  type UserRole,
  clearStoredSession,
  ensureDemoUsersSeeded,
  isDemoModeEnabled,
  readStoredSession,
  registerAccount,
  signInDemoRole,
  signInWithCredentials,
  signOutSupabaseSession,
} from "@/lib/auth";
import {
  DEMO_VAULT_PASSPHRASE,
  DecryptionError,
  decryptJson,
} from "@/lib/crypto";
import {
  ensureDemoSeeded,
  getDb,
  seedRhuMeycauayanDemo,
} from "@/lib/db";
import type { UiLanguage } from "@/lib/i18n";
import {
  type DetectedUserLocation,
  type LocationSource,
  nearestFallbackLocation,
} from "@/lib/ph-locations";
import type { EncounterPhiPayload } from "@/lib/philhealth-validator";

export type ConnectivityMode = "OFFLINE" | "ONLINE";
export type LocationPermissionStatus =
  | "idle"
  | "locating"
  | "granted"
  | "denied"
  | "unavailable";

export interface ToastMessage {
  id: string;
  message: string;
  tone: "teal" | "amber" | "rose" | "emerald";
}

interface KonsultaContextValue {
  isReady: boolean;
  isAuthLoading: boolean;
  user: AuthSession | null;
  login: (
    email: string,
    password: string
  ) => Promise<{ ok: boolean; session?: AuthSession; error?: string }>;
  loginAsDemoRole: (role: UserRole) => Promise<AuthSession>;
  signup: (
    input: RegisterAccountInput
  ) => Promise<{ ok: boolean; session?: AuthSession; error?: string }>;
  logout: () => void;
  language: UiLanguage;
  setLanguage: (lang: UiLanguage) => void;
  toggleLanguage: () => void;
  isDyslexiaMode: boolean;
  toggleDyslexiaMode: () => void;
  tourRequestCount: number;
  openTutorial: () => void;
  connectivityMode: ConnectivityMode;
  setConnectivityMode: (mode: ConnectivityMode) => void;
  toggleConnectivity: () => void;
  vaultPassphrase: string | null;
  isVaultUnlocked: boolean;
  lockVault: () => void;
  unlockVault: (passphrase: string) => Promise<{ ok: boolean; error?: string }>;
  isUnlockModalOpen: boolean;
  openUnlockModal: () => void;
  closeUnlockModal: () => void;
  userLocation: DetectedUserLocation | null;
  locationStatus: LocationPermissionStatus;
  locationError: string | null;
  requestExactLocation: (options?: {
    silent?: boolean;
  }) => Promise<DetectedUserLocation | null>;
  seedDemo: () => Promise<void>;
  isSeeding: boolean;
  toasts: ToastMessage[];
  showToast: (message: string, tone?: ToastMessage["tone"]) => void;
  dismissToast: (id: string) => void;
}

const LANG_STORAGE_KEY = "konsultasync_lang_v1";
const EASY_READ_STORAGE_KEY = "konsultasync_easy_read_v1";
const USER_LOCATION_STORAGE_KEY = "konsultasync_user_location_v1";
const LOCATION_PROMPTED_SESSION_KEY = "konsultasync_location_prompted_v1";
const KonsultaContext = createContext<KonsultaContextValue | null>(null);

export function KonsultaProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [isReady, setIsReady] = useState(false);
  const [isAuthLoading, setIsAuthLoading] = useState(true);
  const [user, setUser] = useState<AuthSession | null>(null);
  const [language, setLanguageState] = useState<UiLanguage>("en");
  const [isDyslexiaMode, setIsDyslexiaMode] = useState(false);
  const [tourRequestCount, setTourRequestCount] = useState(0);
  const [connectivityMode, setConnectivityModeState] =
    useState<ConnectivityMode>("OFFLINE");
  const [vaultPassphrase, setVaultPassphrase] = useState<string | null>(
    isDemoModeEnabled() ? DEMO_VAULT_PASSPHRASE : null
  );
  const [isUnlockModalOpen, setIsUnlockModalOpen] = useState(false);
  const [userLocation, setUserLocation] = useState<DetectedUserLocation | null>(
    null
  );
  const [locationStatus, setLocationStatus] =
    useState<LocationPermissionStatus>("idle");
  const [locationError, setLocationError] = useState<string | null>(null);
  const [isSeeding, setIsSeeding] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const languageRef = useRef<UiLanguage>("en");

  useEffect(() => {
    languageRef.current = language;
  }, [language]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const showToast = useCallback(
    (message: string, tone: ToastMessage["tone"] = "teal") => {
      const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { id, message, tone }]);
      window.setTimeout(() => {
        dismissToast(id);
      }, 4800);
    },
    [dismissToast]
  );

  useEffect(() => {
    let active = true;
    const initTasks = isDemoModeEnabled()
      ? Promise.all([ensureDemoSeeded(), ensureDemoUsersSeeded()])
      : Promise.resolve([undefined, undefined]);

    initTasks
      .then(() => {
        if (!active) return;
        const storedSession = readStoredSession();
        const storedLang =
          typeof window !== "undefined"
            ? window.localStorage.getItem(LANG_STORAGE_KEY)
            : null;
        if (storedLang === "fil" || storedLang === "en") {
          setLanguageState(storedLang);
        }
        const storedEasyRead =
          typeof window !== "undefined"
            ? window.localStorage.getItem(EASY_READ_STORAGE_KEY)
            : null;
        if (storedEasyRead === "true") {
          setIsDyslexiaMode(true);
        }
        const storedLocationRaw =
          typeof window !== "undefined"
            ? window.localStorage.getItem(USER_LOCATION_STORAGE_KEY)
            : null;
        if (storedLocationRaw) {
          try {
            const parsedLocation = JSON.parse(
              storedLocationRaw
            ) as DetectedUserLocation;
            if (
              parsedLocation &&
              typeof parsedLocation.region === "string" &&
              typeof parsedLocation.city === "string" &&
              typeof parsedLocation.barangay === "string"
            ) {
              setUserLocation(parsedLocation);
              setLocationStatus("granted");
            }
          } catch {
            // Ignore malformed location cache
          }
        }
        setUser(storedSession);
        setIsReady(true);
        setIsAuthLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setUser(readStoredSession());
        setIsReady(true);
        setIsAuthLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (typeof document !== "undefined") {
      document.documentElement.dataset.easyRead = isDyslexiaMode ? "true" : "false";
    }
  }, [isDyslexiaMode]);

  const setLanguage = useCallback((lang: UiLanguage) => {
    setLanguageState(lang);
    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem(LANG_STORAGE_KEY, lang);
      } catch {
        // Ignore storage errors
      }
    }
  }, []);

  const toggleLanguage = useCallback(() => {
    setLanguage(language === "en" ? "fil" : "en");
  }, [language, setLanguage]);

  const toggleDyslexiaMode = useCallback(() => {
    setIsDyslexiaMode((prev) => {
      const next = !prev;
      if (typeof window !== "undefined") {
        try {
          window.localStorage.setItem(EASY_READ_STORAGE_KEY, String(next));
        } catch {
          // Ignore storage errors
        }
      }
      return next;
    });
  }, []);

  const openTutorial = useCallback(() => {
    setTourRequestCount((c) => c + 1);
  }, []);

  const login = useCallback(
    async (email: string, password: string) => {
      const res = await signInWithCredentials(email, password);
      if (res.ok && res.session) {
        setUser(res.session);
        showToast(
          `Signed in as ${res.session.fullName} (${ROLE_META[res.session.role].label}).`,
          "teal"
        );
      }
      return res;
    },
    [showToast]
  );

  const loginAsDemoRole = useCallback(
    async (role: UserRole) => {
      const session = await signInDemoRole(role);
      setUser(session);
      showToast(
        `Signed in as ${session.fullName} (${ROLE_META[session.role].label}).`,
        "teal"
      );
      return session;
    },
    [showToast]
  );

  const signup = useCallback(
    async (input: RegisterAccountInput) => {
      const res = await registerAccount(input);
      if (res.ok && res.session) {
        setUser(res.session);
        showToast(
          `Welcome, ${res.session.fullName}! Account created (${ROLE_META[res.session.role].label}).`,
          "emerald"
        );
      }
      return res;
    },
    [showToast]
  );

  const logout = useCallback(() => {
    clearStoredSession();
    void signOutSupabaseSession();
    setUser(null);
    showToast("Signed out safely.", "amber");
  }, [showToast]);

  const setConnectivityMode = useCallback(
    (mode: ConnectivityMode) => {
      setConnectivityModeState(mode);
      showToast(
        mode === "ONLINE"
          ? "Connected to RHU Meycauayan Hotspot, PECWS 3.0 sync channel active."
          : "Switched to OFFLINE (Barangay Health Station Mode), writes persist locally in IndexedDB.",
        mode === "ONLINE" ? "emerald" : "amber"
      );
    },
    [showToast]
  );

  const toggleConnectivity = useCallback(() => {
    setConnectivityMode(connectivityMode === "OFFLINE" ? "ONLINE" : "OFFLINE");
  }, [connectivityMode, setConnectivityMode]);

  const lockVault = useCallback(() => {
    setVaultPassphrase(null);
    showToast(
      "MHO Encryption Vault locked, PHI masked as AES-256-GCM ciphertext (RA 10173 zero-knowledge mode).",
      "amber"
    );
  }, [showToast]);

  const unlockVault = useCallback(
    async (passphrase: string): Promise<{ ok: boolean; error?: string }> => {
      const trimmed = passphrase.trim();
      if (!trimmed) {
        return { ok: false, error: "Please enter the MHO Vault passphrase." };
      }

      const db = getDb();
      if (db) {
        const sample = await db.encounters.orderBy("createdAt").first();
        if (sample) {
          try {
            await decryptJson<EncounterPhiPayload>(sample.encryptedPhi, trimmed);
          } catch (err: unknown) {
            if (err instanceof DecryptionError) {
              return {
                ok: false,
                error:
                  "Incorrect MHO passphrase, AES-256-GCM authentication tag verification failed.",
              };
            }
            return {
              ok: false,
              error: "Unable to verify MHO Vault key in this browser.",
            };
          }
        }
      }

      setVaultPassphrase(trimmed);
      setIsUnlockModalOpen(false);
      showToast(
        "MHO Encryption Vault unlocked, client-side AES-256-GCM decryption active.",
        "emerald"
      );
      return { ok: true };
    },
    [showToast]
  );

  const openUnlockModal = useCallback(() => {
    setIsUnlockModalOpen(true);
  }, []);

  const closeUnlockModal = useCallback(() => {
    setIsUnlockModalOpen(false);
  }, []);

  const requestExactLocation = useCallback(
    async (options?: {
      silent?: boolean;
    }): Promise<DetectedUserLocation | null> => {
      const silent = Boolean(options?.silent);
      const isFil = languageRef.current === "fil";

      if (
        typeof navigator === "undefined" ||
        typeof navigator.geolocation === "undefined"
      ) {
        setLocationStatus("unavailable");
        setLocationError(
          isFil
            ? "Hindi suportado ang Location Services sa browser na ito."
            : "Location Services are unavailable on this browser."
        );
        return null;
      }

      setLocationStatus("locating");
      setLocationError(null);

      return new Promise<DetectedUserLocation | null>((resolve) => {
        navigator.geolocation.getCurrentPosition(
          async (pos) => {
            const { latitude, longitude, accuracy } = pos.coords;
            let resolved: DetectedUserLocation | null = null;

            try {
              const res = await fetch(
                `/api/location/reverse?lat=${encodeURIComponent(
                  latitude
                )}&lon=${encodeURIComponent(longitude)}`,
                { cache: "no-store" }
              );
              if (res.ok) {
                const payload = (await res.json()) as {
                  ok?: boolean;
                  region?: string;
                  city?: string;
                  barangay?: string;
                  streetAddress?: string;
                  source?: LocationSource;
                };
                if (payload.ok && payload.region && payload.city && payload.barangay) {
                  resolved = {
                    region: payload.region,
                    city: payload.city,
                    barangay: payload.barangay,
                    streetAddress:
                      payload.streetAddress || `${payload.barangay} Main Road`,
                    latitude,
                    longitude,
                    accuracyMeters: accuracy,
                    source: payload.source ?? "nominatim",
                    detectedAt: new Date().toISOString(),
                  };
                }
              }
            } catch {
              // Offline fallback below
            }

            if (!resolved) {
              resolved = nearestFallbackLocation(latitude, longitude, accuracy);
            }

            setUserLocation(resolved);
            setLocationStatus("granted");
            setLocationError(null);

            if (typeof window !== "undefined") {
              try {
                window.localStorage.setItem(
                  USER_LOCATION_STORAGE_KEY,
                  JSON.stringify(resolved)
                );
              } catch {
                // Ignore storage quota errors
              }
            }

            if (!silent) {
              showToast(
                isFil
                  ? `Nahanap ang iyong lokasyon: ${resolved.streetAddress}, Brgy. ${resolved.barangay}, ${resolved.city}.`
                  : `Exact location pinned: ${resolved.streetAddress}, Brgy. ${resolved.barangay}, ${resolved.city}.`,
                "emerald"
              );
            }

            resolve(resolved);
          },
          (err) => {
            const denied = err.code === err.PERMISSION_DENIED;
            setLocationStatus(denied ? "denied" : "unavailable");
            const msg = denied
              ? isFil
                ? "Hindi pinayagan ang Location Services. Puwedeng piliin nang mano-mano ang address sa ibaba o subukan ulit."
                : "Location permission was blocked. You can allow Location Services in your browser or choose your address manually."
              : isFil
                ? "Hindi makuha ang eksaktong GPS ngayon. Piliin muna ang iyong lokasyon sa mga dropdown."
                : "Could not read exact GPS signal right now. Choose your location manually or try again.";
            setLocationError(msg);
            if (!silent) {
              showToast(msg, "amber");
            }
            resolve(null);
          },
          {
            enableHighAccuracy: true,
            timeout: 12000,
            maximumAge: 60000,
          }
        );
      });
    },
    [showToast]
  );

  useEffect(() => {
    if (!isReady || typeof window === "undefined") return;
    if (userLocation) return;

    try {
      if (window.sessionStorage.getItem(LOCATION_PROMPTED_SESSION_KEY) === "1") {
        return;
      }
      window.sessionStorage.setItem(LOCATION_PROMPTED_SESSION_KEY, "1");
    } catch {
      // Ignore storage errors
    }

    const timer = window.setTimeout(() => {
      void requestExactLocation({ silent: true });
    }, 200);
    return () => window.clearTimeout(timer);
  }, [isReady, userLocation, requestExactLocation]);

  const seedDemo = useCallback(async () => {
    setIsSeeding(true);
    try {
      const activePassphrase = vaultPassphrase ?? DEMO_VAULT_PASSPHRASE;
      await seedRhuMeycauayanDemo(activePassphrase);
      await ensureDemoUsersSeeded();
      setVaultPassphrase(activePassphrase);
      showToast(
        "Reset RHU Meycauayan pilot dataset: 15,000 citizens, 6 encrypted encounters.",
        "teal"
      );
    } finally {
      setIsSeeding(false);
    }
  }, [vaultPassphrase, showToast]);

  const value = useMemo<KonsultaContextValue>(
    () => ({
      isReady,
      isAuthLoading,
      user,
      login,
      loginAsDemoRole,
      signup,
      logout,
      language,
      setLanguage,
      toggleLanguage,
      isDyslexiaMode,
      toggleDyslexiaMode,
      tourRequestCount,
      openTutorial,
      connectivityMode,
      setConnectivityMode,
      toggleConnectivity,
      vaultPassphrase,
      isVaultUnlocked: vaultPassphrase !== null,
      lockVault,
      unlockVault,
      isUnlockModalOpen,
      openUnlockModal,
      closeUnlockModal,
      userLocation,
      locationStatus,
      locationError,
      requestExactLocation,
      seedDemo,
      isSeeding,
      toasts,
      showToast,
      dismissToast,
    }),
    [
      isReady,
      isAuthLoading,
      user,
      login,
      loginAsDemoRole,
      signup,
      logout,
      language,
      setLanguage,
      toggleLanguage,
      isDyslexiaMode,
      toggleDyslexiaMode,
      tourRequestCount,
      openTutorial,
      connectivityMode,
      setConnectivityMode,
      toggleConnectivity,
      vaultPassphrase,
      lockVault,
      unlockVault,
      isUnlockModalOpen,
      openUnlockModal,
      closeUnlockModal,
      userLocation,
      locationStatus,
      locationError,
      requestExactLocation,
      seedDemo,
      isSeeding,
      toasts,
      showToast,
      dismissToast,
    ]
  );

  return (
    <KonsultaContext.Provider value={value}>
      {children}
      <ToastViewport toasts={toasts} onDismiss={dismissToast} />
    </KonsultaContext.Provider>
  );
}

function ToastViewport({
  toasts,
  onDismiss,
}: {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}) {
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      aria-atomic="false"
      className="pointer-events-none fixed top-16 left-3 right-3 z-50 flex flex-col gap-2 sm:top-[4.25rem] sm:left-auto sm:right-5 sm:max-w-md"
    >
      {toasts.map((toast) => {
        const toneClasses =
          toast.tone === "emerald"
            ? "border-emerald-500/50 bg-emerald-950 text-emerald-50"
            : toast.tone === "amber"
              ? "border-amber-500/50 bg-amber-950 text-amber-50"
              : toast.tone === "rose"
                ? "border-rose-500/50 bg-rose-950 text-rose-50"
                : "border-teal-500/50 bg-stone-900 text-white";

        return (
          <div
            key={toast.id}
            role="status"
            className={`pointer-events-auto flex items-start justify-between gap-3 rounded-2xl border px-4 py-3 text-sm shadow-xl ${toneClasses}`}
          >
            <p className="font-medium leading-snug">{toast.message}</p>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              aria-label="Dismiss notification"
              className="shrink-0 rounded px-1.5 py-0.5 text-xs font-semibold opacity-80 hover:opacity-100"
            >
              ✕
            </button>
          </div>
        );
      })}
    </div>
  );
}

export function useKonsulta(): KonsultaContextValue {
  const ctx = useContext(KonsultaContext);
  if (!ctx) {
    throw new Error("useKonsulta must be used inside KonsultaProvider");
  }
  return ctx;
}
