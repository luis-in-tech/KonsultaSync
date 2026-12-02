import { NextResponse } from "next/server";
import {
  cleanBarangayName,
  nearestFallbackLocation,
  normalizePhRegion,
} from "@/lib/ph-locations";

interface NominatimAddress {
  house_number?: string;
  road?: string;
  pedestrian?: string;
  residential?: string;
  neighbourhood?: string;
  suburb?: string;
  quarter?: string;
  village?: string;
  hamlet?: string;
  city_district?: string;
  city?: string;
  town?: string;
  municipality?: string;
  state_district?: string;
  province?: string;
  state?: string;
  region?: string;
}

interface NominatimResponse {
  display_name?: string;
  address?: NominatimAddress;
}

interface BigDataCloudResponse {
  locality?: string;
  city?: string;
  principalSubdivision?: string;
  localityInfo?: {
    administrative?: Array<{
      name?: string;
      description?: string;
      adminLevel?: number;
    }>;
  };
}

function buildStreetLine(address: NominatimAddress): string {
  const numberPart = address.house_number?.trim() ?? "";
  const roadPart =
    address.road?.trim() ||
    address.residential?.trim() ||
    address.pedestrian?.trim() ||
    address.neighbourhood?.trim() ||
    address.hamlet?.trim() ||
    "";

  if (numberPart && roadPart) {
    return `${numberPart} ${roadPart}`;
  }
  return roadPart;
}

function pickCityWithProvince(address: NominatimAddress): string {
  const cityRaw =
    address.city?.trim() ||
    address.town?.trim() ||
    address.municipality?.trim() ||
    "";
  const provinceRaw =
    address.province?.trim() || address.state_district?.trim() || "";

  if (cityRaw && provinceRaw && !cityRaw.toLowerCase().includes(provinceRaw.toLowerCase())) {
    if (provinceRaw.toLowerCase() !== "metro manila") {
      return `${cityRaw}, ${provinceRaw}`;
    }
  }
  return cityRaw || provinceRaw || "City of Meycauayan, Bulacan";
}

function pickBarangay(address: NominatimAddress): string {
  const candidate =
    address.quarter ||
    address.suburb ||
    address.village ||
    address.neighbourhood ||
    address.city_district ||
    "";
  return cleanBarangayName(candidate) || "Poblacion";
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const lat = Number(url.searchParams.get("lat"));
  const lon = Number(url.searchParams.get("lon"));

  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lon) ||
    lat < -90 ||
    lat > 90 ||
    lon < -180 ||
    lon > 180
  ) {
    return NextResponse.json(
      { ok: false, error: "Invalid latitude or longitude coordinates." },
      { status: 400 }
    );
  }

  try {
    const nominatimUrl = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
      lat
    )}&lon=${encodeURIComponent(lon)}&zoom=18&addressdetails=1&accept-language=en`;

    const res = await fetch(nominatimUrl, {
      headers: {
        "User-Agent": "KonsultaSync-HealthPortal/1.0 (https://konsultasync.vercel.app)",
      },
      signal: AbortSignal.timeout(5500),
      cache: "no-store",
    });

    if (res.ok) {
      const data = (await res.json()) as NominatimResponse;
      if (data.address) {
        const addr = data.address;
        const city = pickCityWithProvince(addr);
        const region = normalizePhRegion(addr.region ?? addr.state, addr.province, city);
        const barangay = pickBarangay(addr);
        const streetAddress =
          buildStreetLine(addr) || `${barangay} Main Road`;

        return NextResponse.json({
          ok: true,
          region,
          city,
          barangay,
          streetAddress,
          latitude: lat,
          longitude: lon,
          source: "nominatim" as const,
        });
      }
    }
  } catch {
    // Fall through to BigDataCloud reverse geocode
  }

  try {
    const bdcUrl = `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${encodeURIComponent(
      lat
    )}&longitude=${encodeURIComponent(lon)}&localityLanguage=en`;

    const bdcRes = await fetch(bdcUrl, {
      signal: AbortSignal.timeout(4500),
      cache: "no-store",
    });

    if (bdcRes.ok) {
      const bdc = (await bdcRes.json()) as BigDataCloudResponse;
      const adminList = bdc.localityInfo?.administrative ?? [];
      const provinceAdmin = adminList.find((a) => a.adminLevel === 4)?.name;
      const brgyAdmin =
        adminList.find((a) => (a.adminLevel ?? 0) >= 8)?.name ?? bdc.locality;

      const cityRaw = bdc.city?.trim() || "City of Meycauayan";
      const city =
        provinceAdmin && !cityRaw.toLowerCase().includes(provinceAdmin.toLowerCase())
          ? `${cityRaw}, ${provinceAdmin}`
          : cityRaw;
      const region = normalizePhRegion(
        bdc.principalSubdivision,
        provinceAdmin,
        city
      );
      const barangay = cleanBarangayName(brgyAdmin) || "Poblacion";

      return NextResponse.json({
        ok: true,
        region,
        city,
        barangay,
        streetAddress: `${barangay} Main Road`,
        latitude: lat,
        longitude: lon,
        source: "bigdatacloud" as const,
      });
    }
  } catch {
    // Fall through to offline Philippine municipal nearest match
  }

  const fallback = nearestFallbackLocation(lat, lon);
  return NextResponse.json({
    ok: true,
    region: fallback.region,
    city: fallback.city,
    barangay: fallback.barangay,
    streetAddress: fallback.streetAddress,
    latitude: lat,
    longitude: lon,
    source: fallback.source,
  });
}
