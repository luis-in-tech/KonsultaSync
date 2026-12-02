import { type LocalUserRecord, type UserRole, getDb } from "./db";
import { makeValidPin, normalizePin } from "./philhealth-validator";
import { getSupabaseBrowserClient } from "./supabase";

export type { LocalUserRecord, UserRole };

export type Permission =
  | "view_home"
  | "view_lgu_dashboard"
  | "intake_patient"
  | "view_all_claims"
  | "rectify_and_sync"
  | "inspect_xml"
  | "view_audit"
  | "manage_vault"
  | "view_patient_portal"
  | "seed_demo";

export const VALID_USER_ROLES: readonly UserRole[] = [
  "MHO_ADMIN",
  "ENCODER",
  "BHW",
  "PATIENT",
];

export function isDemoModeEnabled(): boolean {
  return process.env.NEXT_PUBLIC_DEMO_MODE !== "false";
}

export function isValidUserRole(value: string | null | undefined): value is UserRole {
  return Boolean(value && VALID_USER_ROLES.includes(value as UserRole));
}

export const ROLE_PERMISSIONS: Record<UserRole, readonly Permission[]> = {
  MHO_ADMIN: [
    "view_home",
    "view_lgu_dashboard",
    "intake_patient",
    "view_all_claims",
    "rectify_and_sync",
    "inspect_xml",
    "view_audit",
    "manage_vault",
    "seed_demo",
  ],
  ENCODER: [
    "view_home",
    "view_lgu_dashboard",
    "intake_patient",
    "view_all_claims",
    "rectify_and_sync",
    "inspect_xml",
    "manage_vault",
  ],
  BHW: ["view_home", "intake_patient", "manage_vault"],
  PATIENT: ["view_patient_portal"],
};

export interface RoleMetadata {
  role: UserRole;
  label: string;
  labelFil: string;
  shortDesc: string;
  shortDescFil: string;
  homeRoute: string;
}

export const ROLE_META: Record<UserRole, RoleMetadata> = {
  MHO_ADMIN: {
    role: "MHO_ADMIN",
    label: "MHO / LGU Admin",
    labelFil: "Pinuno ng RHU / MHO",
    shortDesc: "Full revenue dashboard, claims sync, encryption vault & audit logs",
    shortDescFil: "Buong ulat ng RHU, pagpapadala ng claims, encryption vault, at tala ng seguridad",
    homeRoute: "/",
  },
  ENCODER: {
    role: "ENCODER",
    label: "RHU Claims Encoder",
    labelFil: "RHU Claims Encoder",
    shortDesc: "Fix claim defects, verify eClaims 3.0 XML & transmit batches",
    shortDescFil: "Mag-ayos ng kulang o maling detalye sa claim at magpadala sa PhilHealth",
    homeRoute: "/",
  },
  BHW: {
    role: "BHW",
    label: "Barangay Health Worker",
    labelFil: "Barangay Health Worker / Nars",
    shortDesc: "Offline-first patient check-up intake at the Barangay Health Station",
    shortDescFil: "Magtala ng bagong check-up ng pasyente sa barangay kahit walang internet",
    homeRoute: "/",
  },
  PATIENT: {
    role: "PATIENT",
    label: "Rural Citizen / Patient",
    labelFil: "Mamamayan / Pasyente",
    shortDesc: "Simple view of your free Konsulta check-ups, labs & medicines",
    shortDescFil: "Tingnan ang inyong libreng check-up, laboratoryo, at mga gamot sa Konsulta",
    homeRoute: "/portal",
  },
};

export function hasPermission(role: UserRole, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role].includes(permission);
}

export function canAccessRoute(role: UserRole, pathname: string): boolean {
  if (pathname === "/login" || pathname === "/signup") return true;
  if (pathname === "/") return hasPermission(role, "view_home");
  if (pathname.startsWith("/intake")) return hasPermission(role, "intake_patient");
  if (pathname.startsWith("/claims")) return hasPermission(role, "view_all_claims");
  if (pathname.startsWith("/sync")) return hasPermission(role, "rectify_and_sync");
  if (pathname.startsWith("/audit")) return hasPermission(role, "view_audit");
  if (pathname.startsWith("/portal"))
    return hasPermission(role, "view_patient_portal");
  return false;
}

export interface AuthSession {
  userId: string;
  fullName: string;
  email: string;
  role: UserRole;
  region?: string;
  city?: string;
  barangay: string;
  streetAddress?: string;
  philhealthPin?: string;
  authMode: "supabase" | "local-offline";
  accessToken?: string;
  signedInAt: string;
}

export interface DemoAccountSpec {
  id: string;
  fullName: string;
  email: string;
  password: string;
  role: UserRole;
  barangay: string;
  philhealthPin?: string;
}

export const DEMO_ACCOUNTS: readonly DemoAccountSpec[] = [
  {
    id: "usr_demo_mho",
    fullName: "Dr. Rafael M. Alonzo, MD",
    email: "mho@meycauayan.gov.ph",
    password: "MHO-2026!",
    role: "MHO_ADMIN",
    barangay: "Malhacan",
  },
  {
    id: "usr_demo_encoder",
    fullName: "Angelica T. Pascual, RN",
    email: "encoder@meycauayan.gov.ph",
    password: "RHU-2026!",
    role: "ENCODER",
    barangay: "Calvario",
  },
  {
    id: "usr_demo_bhw",
    fullName: "Kristine Joy Ramos (BHW)",
    email: "bhw.bancal@meycauayan.gov.ph",
    password: "BHW-2026!",
    role: "BHW",
    barangay: "Bancal",
  },
  {
    id: "usr_demo_patient",
    fullName: "Maria Clara Santos",
    email: "mariaclara@konsulta.ph",
    password: "KONSULTA-2026",
    role: "PATIENT",
    barangay: "Malhacan",
    philhealthPin: makeValidPin("03", "194827561"),
  },
];

const SESSION_STORAGE_KEY = "konsultasync_auth_session_v1";
let usersSeedPromise: Promise<void> | null = null;

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

function bytesToBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== "undefined") {
    return Buffer.from(bytes).toString("base64");
  }
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBytes(base64: string): Uint8Array {
  if (typeof Buffer !== "undefined") {
    return new Uint8Array(Buffer.from(base64, "base64"));
  }
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export async function hashPassword(
  password: string,
  saltBase64?: string
): Promise<{ salt: string; hash: string }> {
  if (
    typeof globalThis === "undefined" ||
    typeof globalThis.crypto === "undefined" ||
    typeof globalThis.crypto.subtle === "undefined"
  ) {
    throw new Error("Web Crypto API is required for authentication.");
  }

  const saltBytes = saltBase64
    ? base64ToBytes(saltBase64)
    : globalThis.crypto.getRandomValues(new Uint8Array(16));

  const encoder = new TextEncoder();
  const baseKey = await globalThis.crypto.subtle.importKey(
    "raw",
    toArrayBuffer(encoder.encode(password)),
    "PBKDF2",
    false,
    ["deriveBits"]
  );

  const derivedBits = await globalThis.crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      salt: toArrayBuffer(saltBytes),
      iterations: 60_000,
      hash: "SHA-256",
    },
    baseKey,
    256
  );

  return {
    salt: bytesToBase64(saltBytes),
    hash: bytesToBase64(new Uint8Array(derivedBits)),
  };
}

export async function verifyPassword(
  password: string,
  saltBase64: string,
  expectedHashBase64: string
): Promise<boolean> {
  const { hash } = await hashPassword(password, saltBase64);
  return hash === expectedHashBase64;
}

export async function ensureDemoUsersSeeded(): Promise<void> {
  if (!isDemoModeEnabled()) return;
  const db = getDb();
  if (!db) return;

  if (usersSeedPromise) {
    await usersSeedPromise;
    return;
  }

  usersSeedPromise = (async () => {
    const existing = await db.users.count();
    if (existing > 0) return;

    const nowIso = new Date().toISOString();
    const records: LocalUserRecord[] = await Promise.all(
      DEMO_ACCOUNTS.map(async (acc) => {
        const { salt, hash } = await hashPassword(acc.password);
        return {
          id: acc.id,
          fullName: acc.fullName,
          email: acc.email.toLowerCase(),
          role: acc.role,
          barangay: acc.barangay,
          philhealthPin: acc.philhealthPin,
          passwordSalt: salt,
          passwordHash: hash,
          createdAt: nowIso,
        };
      })
    );

    await db.users.bulkPut(records);
  })();

  try {
    await usersSeedPromise;
  } finally {
    usersSeedPromise = null;
  }
}

export function readStoredSession(): AuthSession | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AuthSession>;
    if (!parsed.userId || !parsed.email || !isValidUserRole(parsed.role)) {
      return null;
    }
    return {
      userId: parsed.userId,
      fullName: parsed.fullName ?? "RHU User",
      email: parsed.email,
      role: parsed.role,
      barangay: parsed.barangay ?? "Malhacan",
      philhealthPin: parsed.philhealthPin,
      authMode: parsed.authMode ?? "local-offline",
      accessToken: parsed.accessToken,
      signedInAt: parsed.signedInAt ?? new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export function saveStoredSession(session: AuthSession): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearStoredSession(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(SESSION_STORAGE_KEY);
  } catch {
    // Ignore
  }
}

export async function signOutSupabaseSession(): Promise<void> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) return;
  try {
    await supabase.auth.signOut();
  } catch {
    // Offline sign-out still clears local session
  }
}

export async function getActiveAccessToken(): Promise<string | null> {
  const supabase = getSupabaseBrowserClient();
  if (supabase) {
    try {
      const { data } = await supabase.auth.getSession();
      if (data.session?.access_token) {
        return data.session.access_token;
      }
    } catch {
      // Fall back to stored session token
    }
  }
  return readStoredSession()?.accessToken ?? null;
}

export async function buildAuthorizedHeaders(
  role: UserRole
): Promise<Record<string, string>> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "x-konsulta-role": role,
  };
  const token = await getActiveAccessToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

export async function requestPasswordReset(
  emailRaw: string
): Promise<{ ok: boolean; message: string }> {
  const email = emailRaw.trim().toLowerCase();
  if (!email.includes("@")) {
    return { ok: false, message: "Please enter a valid email address first." };
  }

  const supabase = getSupabaseBrowserClient();
  if (!supabase) {
    return {
      ok: false,
      message:
        "Password reset emails require an active Supabase connection. You can still sign in offline.",
    };
  }

  try {
    const redirectTo =
      typeof window !== "undefined" ? `${window.location.origin}/login` : undefined;
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo,
    });
    if (error) {
      return { ok: false, message: error.message };
    }
    return {
      ok: true,
      message: `Password reset link sent to ${email}. Check your inbox.`,
    };
  } catch {
    return {
      ok: false,
      message: "Unable to reach Supabase Auth right now. Check your internet connection.",
    };
  }
}

export interface RegisterAccountInput {
  fullName: string;
  email: string;
  password: string;
  role: UserRole;
  region?: string;
  city?: string;
  barangay: string;
  streetAddress?: string;
  philhealthPin?: string;
}

export async function registerAccount(
  input: RegisterAccountInput
): Promise<{
  ok: boolean;
  session?: AuthSession;
  needsEmailConfirmation?: boolean;
  error?: string;
}> {
  const email = input.email.trim().toLowerCase();
  const fullName = input.fullName.trim();
  const normalizedPin = input.philhealthPin
    ? normalizePin(input.philhealthPin)
    : undefined;

  if (fullName.length < 2) {
    return { ok: false, error: "Please enter your full name." };
  }
  if (!email.includes("@")) {
    return { ok: false, error: "Please enter a valid email address." };
  }
  if (input.password.length < 6) {
    return {
      ok: false,
      error: "Password must be at least 6 characters long.",
    };
  }

  await ensureDemoUsersSeeded();
  const db = getDb();
  if (!db) {
    return { ok: false, error: "Local storage unavailable." };
  }

  const existing = await db.users.where("email").equals(email).first();
  if (existing) {
    return {
      ok: false,
      error: "An account with this email already exists. Please sign in instead.",
    };
  }

  let authMode: AuthSession["authMode"] = "local-offline";
  let userId = `usr_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  let accessToken: string | undefined;
  let needsEmailConfirmation = false;

  const supabase = getSupabaseBrowserClient();
  if (supabase) {
    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password: input.password,
        options: {
          data: {
            full_name: fullName,
            role: input.role,
            region: input.region,
            city: input.city,
            barangay: input.barangay,
            street_address: input.streetAddress,
            philhealth_pin: normalizedPin,
          },
        },
      });
      if (!error && data.user) {
        authMode = "supabase";
        userId = data.user.id;
        accessToken = data.session?.access_token;
        needsEmailConfirmation = !data.session;

        if (data.session) {
          await supabase.from("user_profiles").upsert({
            id: data.user.id,
            email,
            full_name: fullName,
            role: input.role,
            barangay: input.barangay,
            philhealth_pin: normalizedPin ?? null,
          });
        }
      }
    } catch {
      // Seamless local offline fallback
    }
  }

  const { salt, hash } = await hashPassword(input.password);
  const nowIso = new Date().toISOString();

  await db.users.put({
    id: userId,
    fullName,
    email,
    role: input.role,
    region: input.region,
    city: input.city,
    barangay: input.barangay,
    streetAddress: input.streetAddress,
    philhealthPin: normalizedPin || undefined,
    passwordSalt: salt,
    passwordHash: hash,
    createdAt: nowIso,
  });

  const session: AuthSession = {
    userId,
    fullName,
    email,
    role: input.role,
    region: input.region,
    city: input.city,
    barangay: input.barangay,
    streetAddress: input.streetAddress,
    philhealthPin: normalizedPin || undefined,
    authMode,
    accessToken,
    signedInAt: nowIso,
  };

  saveStoredSession(session);
  return { ok: true, session, needsEmailConfirmation };
}

export async function signInWithCredentials(
  emailRaw: string,
  password: string
): Promise<{ ok: boolean; session?: AuthSession; error?: string }> {
  const email = emailRaw.trim().toLowerCase();
  if (!email || !password) {
    return { ok: false, error: "Please enter both your email and password." };
  }

  await ensureDemoUsersSeeded();
  const db = getDb();

  const supabase = getSupabaseBrowserClient();
  if (supabase) {
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      if (!error && data.user) {
        const meta = data.user.user_metadata as {
          full_name?: string;
          role?: string;
          region?: string;
          city?: string;
          barangay?: string;
          street_address?: string;
          philhealth_pin?: string;
        };
        const role: UserRole = isValidUserRole(meta.role)
          ? meta.role
          : "BHW";

        if (data.session) {
          await supabase.from("user_profiles").upsert({
            id: data.user.id,
            email,
            full_name: meta.full_name ?? email,
            role,
            barangay: meta.barangay ?? "Malhacan",
            philhealth_pin: meta.philhealth_pin ?? null,
          });
        }

        const session: AuthSession = {
          userId: data.user.id,
          fullName: meta.full_name ?? email,
          email,
          role,
          region: meta.region,
          city: meta.city,
          barangay: meta.barangay ?? "Malhacan",
          streetAddress: meta.street_address,
          philhealthPin: meta.philhealth_pin,
          authMode: "supabase",
          accessToken: data.session?.access_token,
          signedInAt: new Date().toISOString(),
        };
        saveStoredSession(session);
        return { ok: true, session };
      }
    } catch {
      // Fall back to local IndexedDB authentication
    }
  }

  if (!db) {
    return { ok: false, error: "Local database is unavailable." };
  }

  const localUser = await db.users.where("email").equals(email).first();
  if (!localUser) {
    return {
      ok: false,
      error: "No account found with that email. Check spelling or sign up.",
    };
  }

  const valid = await verifyPassword(
    password,
    localUser.passwordSalt,
    localUser.passwordHash
  );
  if (!valid) {
    return { ok: false, error: "Incorrect password. Please try again." };
  }

  const session: AuthSession = {
    userId: localUser.id,
    fullName: localUser.fullName,
    email: localUser.email,
    role: localUser.role,
    region: localUser.region,
    city: localUser.city,
    barangay: localUser.barangay,
    streetAddress: localUser.streetAddress,
    philhealthPin: localUser.philhealthPin,
    authMode: "local-offline",
    signedInAt: new Date().toISOString(),
  };

  saveStoredSession(session);
  return { ok: true, session };
}

export async function signInDemoRole(role: UserRole): Promise<AuthSession> {
  await ensureDemoUsersSeeded();
  const demo =
    DEMO_ACCOUNTS.find((a) => a.role === role) ?? DEMO_ACCOUNTS[0];

  const session: AuthSession = {
    userId: demo.id,
    fullName: demo.fullName,
    email: demo.email,
    role: demo.role,
    barangay: demo.barangay,
    philhealthPin: demo.philhealthPin,
    authMode: "local-offline",
    signedInAt: new Date().toISOString(),
  };
  saveStoredSession(session);
  return session;
}
