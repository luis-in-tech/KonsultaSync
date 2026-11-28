import { NextResponse } from "next/server";
import { isDemoModeEnabled, isValidUserRole } from "@/lib/auth";
import {
  ANNUAL_CAPITATION_PHP,
  KONSULTASYNC_FEE_PHP,
  RHU_MEYCAUAYAN_CONFIG,
} from "@/lib/philhealth-validator";
import { verifySupabaseUserFromToken } from "@/lib/supabase";

function extractBearerToken(request: Request): string | null {
  const auth = request.headers.get("authorization");
  if (!auth) return null;
  if (!auth.toLowerCase().startsWith("bearer ")) return null;
  const token = auth.slice(7).trim();
  return token.length > 0 ? token : null;
}

export async function GET(request: Request) {
  const bearerToken = extractBearerToken(request);
  const verifiedUser = bearerToken
    ? await verifySupabaseUserFromToken(bearerToken)
    : null;

  if (bearerToken && !verifiedUser) {
    return NextResponse.json(
      { ok: false, error: "Invalid or expired Supabase session token." },
      { status: 401 }
    );
  }

  let effectiveRole: "MHO_ADMIN" | "ENCODER" | "BHW" | "PATIENT";
  if (verifiedUser) {
    effectiveRole = verifiedUser.role;
  } else {
    if (!isDemoModeEnabled()) {
      return NextResponse.json(
        { ok: false, error: "Authentication required (Bearer token missing)." },
        { status: 401 }
      );
    }
    const roleHeader = request.headers.get("x-konsulta-role");
    if (!isValidUserRole(roleHeader)) {
      return NextResponse.json(
        { ok: false, error: "Authentication required (missing or invalid role)." },
        { status: 401 }
      );
    }
    effectiveRole = roleHeader;
  }

  if (effectiveRole !== "MHO_ADMIN" && effectiveRole !== "ENCODER") {
    return NextResponse.json(
      {
        ok: false,
        error:
          "Forbidden: LGU capitation analytics are restricted to MHO Admin and RHU Encoder roles.",
      },
      { status: 403 }
    );
  }

  if (verifiedUser) {
    try {
      const { data, error } = await verifiedUser.client
        .from("pecws_claims")
        .select("claim_number, tranche, capitation_amount_php, status");

      if (!error && Array.isArray(data)) {
        const totalRecoveredPhp = data.reduce(
          (sum, row) => sum + Number(row.capitation_amount_php ?? 0),
          0
        );
        return NextResponse.json({
          ok: true,
          mode: "supabase",
          facility: RHU_MEYCAUAYAN_CONFIG,
          economics: {
            annualCapitationPerCitizenPhp: ANNUAL_CAPITATION_PHP,
            konsultaSyncFeePerClaimPhp: KONSULTASYNC_FEE_PHP,
          },
          cloudSyncedCount: data.length,
          cloudRecoveredPhp: totalRecoveredPhp,
          cloudAccruedFeePhp: data.length * KONSULTASYNC_FEE_PHP,
        });
      }
    } catch {
      // Fall through cleanly to local-cloud-fallback response.
    }
  }

  return NextResponse.json({
    ok: true,
    mode: "local-cloud-fallback",
    facility: RHU_MEYCAUAYAN_CONFIG,
    economics: {
      annualCapitationPerCitizenPhp: ANNUAL_CAPITATION_PHP,
      konsultaSyncFeePerClaimPhp: KONSULTASYNC_FEE_PHP,
    },
    cloudSyncedCount: 0,
    cloudRecoveredPhp: 0,
    cloudAccruedFeePhp: 0,
  });
}
