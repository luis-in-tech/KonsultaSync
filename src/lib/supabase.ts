import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { UserRole } from "./db";

let browserClient: SupabaseClient | null = null;

function readSupabaseEnv(): { url: string; anonKey: string } | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  if (!url || !anonKey || !url.startsWith("http")) {
    return null;
  }
  return { url, anonKey };
}

export function isSupabaseConfigured(): boolean {
  return readSupabaseEnv() !== null;
}

export function getSupabaseClient(): SupabaseClient | null {
  const env = readSupabaseEnv();
  if (!env) return null;

  return createClient(env.url, env.anonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

export function getSupabaseBrowserClient(): SupabaseClient | null {
  if (typeof window === "undefined") {
    return getSupabaseClient();
  }
  const env = readSupabaseEnv();
  if (!env) return null;

  if (!browserClient) {
    browserClient = createClient(env.url, env.anonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
      },
    });
  }
  return browserClient;
}

export function getSupabaseServerClientWithToken(
  accessToken: string
): SupabaseClient | null {
  const env = readSupabaseEnv();
  const trimmed = accessToken.trim();
  if (!env || !trimmed) return null;

  return createClient(env.url, env.anonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
    global: {
      headers: {
        Authorization: `Bearer ${trimmed}`,
      },
    },
  });
}

function isSupportedRole(value: unknown): value is UserRole {
  return (
    value === "MHO_ADMIN" ||
    value === "ENCODER" ||
    value === "BHW" ||
    value === "PATIENT"
  );
}

export interface VerifiedSupabaseUser {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  barangay: string;
  client: SupabaseClient;
}

export async function verifySupabaseUserFromToken(
  accessToken: string
): Promise<VerifiedSupabaseUser | null> {
  const scopedClient = getSupabaseServerClientWithToken(accessToken);
  if (!scopedClient) return null;

  try {
    const { data: userData, error: authError } = await scopedClient.auth.getUser(
      accessToken
    );
    if (authError || !userData.user) {
      return null;
    }

    const authUser = userData.user;
    const meta = (authUser.user_metadata ?? {}) as {
      full_name?: unknown;
      role?: unknown;
      barangay?: unknown;
    };

    let role: UserRole = isSupportedRole(meta.role) ? meta.role : "PATIENT";
    let fullName =
      typeof meta.full_name === "string" && meta.full_name.trim()
        ? meta.full_name.trim()
        : authUser.email ?? "RHU User";
    let barangay =
      typeof meta.barangay === "string" && meta.barangay.trim()
        ? meta.barangay.trim()
        : "Malhacan";

    const { data: profile } = await scopedClient
      .from("user_profiles")
      .select("role, full_name, barangay")
      .eq("id", authUser.id)
      .maybeSingle();

    if (profile) {
      const row = profile as {
        role?: unknown;
        full_name?: unknown;
        barangay?: unknown;
      };
      if (isSupportedRole(row.role)) role = row.role;
      if (typeof row.full_name === "string" && row.full_name.trim()) {
        fullName = row.full_name.trim();
      }
      if (typeof row.barangay === "string" && row.barangay.trim()) {
        barangay = row.barangay.trim();
      }
    }

    return {
      id: authUser.id,
      email: authUser.email ?? "",
      fullName,
      role,
      barangay,
      client: scopedClient,
    };
  } catch {
    return null;
  }
}
