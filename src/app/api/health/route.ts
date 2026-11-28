import { NextResponse } from "next/server";
import { isDemoModeEnabled } from "@/lib/auth";
import { RHU_MEYCAUAYAN_CONFIG } from "@/lib/philhealth-validator";
import { isSupabaseConfigured } from "@/lib/supabase";

export async function GET() {
  const endpoint = process.env.PHILHEALTH_PECWS_ENDPOINT?.trim();
  const apiKey = process.env.PHILHEALTH_FACILITY_API_KEY?.trim();

  return NextResponse.json({
    ok: true,
    supabaseConfigured: isSupabaseConfigured(),
    demoMode: isDemoModeEnabled(),
    philhealthGatewayConfigured: Boolean(
      endpoint && apiKey && endpoint.startsWith("http")
    ),
    facilityCode: RHU_MEYCAUAYAN_CONFIG.facilityCode,
    facilityName: RHU_MEYCAUAYAN_CONFIG.facilityName,
  });
}
