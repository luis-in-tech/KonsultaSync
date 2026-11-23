import { NextResponse } from "next/server";
import { isValidUserRole } from "@/lib/auth";
import {
  ANNUAL_CAPITATION_PHP,
  KONSULTASYNC_FEE_PHP,
  RHU_MEYCAUAYAN_CONFIG,
} from "@/lib/philhealth-validator";
import { getSupabaseClient } from "@/lib/supabase";

export async function GET(request: Request) {
  const roleHeader = request.headers.get("x-konsulta-role");
  if (!isValidUserRole(roleHeader)) {
    return NextResponse.json(
      { ok: false, error: "Authentication required (missing or invalid role)." },
      { status: 401 }
    );
  }
  if (roleHeader !== "MHO_ADMIN" && roleHeader !== "ENCODER") {
    return NextResponse.json(
      {
        ok: false,
        error:
          "Forbidden: LGU capitation analytics are restricted to MHO Admin and RHU Encoder roles.",
      },
      { status: 403 }
    );
  }

  const supabase = getSupabaseClient();

  if (supabase) {
    try {
      const { data, error } = await supabase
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
