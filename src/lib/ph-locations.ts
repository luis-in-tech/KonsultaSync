import { RHU_MEYCAUAYAN_CONFIG } from "./philhealth-validator";

export interface PhilippineAddressValue {
  region: string;
  city: string;
  barangay: string;
  streetAddress: string;
}

export type LocationSource = "nominatim" | "bigdatacloud" | "offline-nearest";

export interface DetectedUserLocation extends PhilippineAddressValue {
  latitude: number;
  longitude: number;
  accuracyMeters?: number;
  source: LocationSource;
  detectedAt: string;
}

export const DEFAULT_PH_ADDRESS: PhilippineAddressValue = {
  region: "Region III (Central Luzon)",
  city: "City of Meycauayan, Bulacan",
  barangay: "Malhacan",
  streetAddress: "MacArthur Highway",
};

interface CityEntry {
  name: string;
  barangays: readonly string[];
  streetsByBarangay?: Record<string, readonly string[]>;
  defaultStreets: readonly string[];
  lat: number;
  lon: number;
}

interface RegionEntry {
  name: string;
  aliases: readonly string[];
  cities: readonly CityEntry[];
}

const DEFAULT_RURAL_STREETS: readonly string[] = [
  "Rizal Street",
  "Mabini Street",
  "Poblacion Main Road",
  "Purok 1",
  "Purok 2",
  "Sitio Centro",
];

const PH_DIRECTORY: readonly RegionEntry[] = [
  {
    name: "Region III (Central Luzon)",
    aliases: [
      "region iii",
      "central luzon",
      "gitnang luzon",
      "bulacan",
      "pampanga",
      "tarlac",
      "nueva ecija",
      "bataan",
      "zambales",
      "aurora",
    ],
    cities: [
      {
        name: "City of Meycauayan, Bulacan",
        lat: 14.7369,
        lon: 120.9608,
        barangays: RHU_MEYCAUAYAN_CONFIG.barangays,
        streetsByBarangay: {
          Malhacan: [
            "MacArthur Highway",
            "Malhacan Road",
            "Pacheco Village Street",
            "El Pueblo Road",
            "Sitio Tugatog",
          ],
          Calvario: [
            "MacArthur Highway",
            "Calvario Plaza Street",
            "Zamora Street",
            "Banga-Calvario Boundary Road",
          ],
          Saluysoy: [
            "Saluysoy Main Road",
            "St. Francis Street",
            "Purok 3 Saluysoy",
            "San Diego Street",
          ],
          Bancal: [
            "MacArthur Highway",
            "Bancal Extension",
            "Meycauayan Bridge Approach",
            "Purok 1 Bancal",
          ],
          Banga: [
            "Banga Road",
            "Zamora Extension",
            "M.H. del Pilar Street",
            "Purok 2 Banga",
          ],
          Camalig: [
            "Camalig Road",
            "Meycauayan-Camalig Bypass",
            "Sitio Bahay Pare Road",
            "Purok 4 Camalig",
          ],
          Iba: [
            "Iba Main Road",
            "MacArthur Service Road",
            "Sitio Looban",
            "Purok 2 Iba",
          ],
          Lawa: [
            "Lawa Main Road",
            "Sterling Industrial Avenue",
            "Villas del Pueblo Street",
            "Purok 1 Lawa",
          ],
          Pajo: [
            "Pajo-Malhacan Road",
            "Iba-Pajo Link Road",
            "Sitio Pajo Centro",
            "Purok 3 Pajo",
          ],
          Pandayan: [
            "Pandayan Main Road",
            "Abacan Subdivision Road",
            "Purok 2 Pandayan",
            "Mabini Extension",
          ],
          Perez: [
            "Perez Road",
            "Northville 3 Access Road",
            "Camalig-Perez Road",
            "Purok 1 Perez",
          ],
          Zamora: [
            "Zamora Street",
            "Poblacion Market Road",
            "Calvario-Zamora Alley",
            "Purok 1 Zamora",
          ],
        },
        defaultStreets: [
          "MacArthur Highway",
          "Malhacan Road",
          "Poblacion Street",
          "Purok 1",
          "Purok 2",
        ],
      },
      {
        name: "Marilao, Bulacan",
        lat: 14.758,
        lon: 120.948,
        barangays: [
          "Abangan Norte",
          "Abangan Sur",
          "Ibayo",
          "Loma de Gato",
          "Poblacion I",
          "Prenza I",
          "Saog",
          "Tabing Ilog",
        ],
        defaultStreets: ["MacArthur Highway", "Villarica Road", "Sandico Street", "Purok 1"],
      },
      {
        name: "City of Malolos, Bulacan",
        lat: 14.8433,
        lon: 120.8114,
        barangays: [
          "Anilao",
          "Atlag",
          "Babatnin",
          "Dakila",
          "Guinhawa",
          "Lugam",
          "Mojon",
          "San Gabriel",
          "Sumapang Matanda",
        ],
        defaultStreets: ["Paseo del Congreso", "MacArthur Highway", "Capitol View Park", "Purok 1"],
      },
      {
        name: "City of San Jose del Monte, Bulacan",
        lat: 14.8139,
        lon: 121.0453,
        barangays: [
          "Bagong Buhay",
          "Gaya-Gaya",
          "Graceville",
          "Kaypian",
          "Muzon",
          "Poblacion",
          "San Manuel",
          "Tungkong Mangga",
        ],
        defaultStreets: ["Quirino Highway", "Igay Road", "Gov. Halili Avenue", "Purok 1"],
      },
      {
        name: "City of San Fernando, Pampanga",
        lat: 15.0286,
        lon: 120.6897,
        barangays: [
          "Del Pilar",
          "Dolores",
          "San Agustin",
          "San Nicolas",
          "Sindalan",
          "Sto. Rosario",
        ],
        defaultStreets: ["Jose Abad Santos Avenue", "MacArthur Highway", "Consunji Street", "Purok 1"],
      },
    ],
  },
  {
    name: "NCR (National Capital Region)",
    aliases: [
      "ncr",
      "national capital region",
      "metro manila",
      "manila",
      "quezon city",
      "caloocan",
      "valenzuela",
      "makati",
      "pasig",
      "taguig",
    ],
    cities: [
      {
        name: "Valenzuela City",
        lat: 14.7011,
        lon: 120.983,
        barangays: [
          "Dalandanan",
          "Gen. T. de Leon",
          "Karuhatan",
          "Malanday",
          "Malinta",
          "Marulas",
          "Paso de Blas",
          "Ugong",
        ],
        defaultStreets: ["MacArthur Highway", "Maysan Road", "Gov. I. Santiago Road", "Purok 1"],
      },
      {
        name: "Quezon City",
        lat: 14.676,
        lon: 121.0437,
        barangays: [
          "Bagong Silangan",
          "Batasan Hills",
          "Commonwealth",
          "Diliman",
          "Fairview",
          "Novaliches Proper",
          "Payatas",
        ],
        defaultStreets: ["Commonwealth Avenue", "Quezon Avenue", "Quirino Highway", "Katipunan Avenue"],
      },
      {
        name: "City of Manila",
        lat: 14.5995,
        lon: 120.9842,
        barangays: ["Ermita", "Intramuros", "Malate", "Sampaloc", "Santa Cruz", "Tondo"],
        defaultStreets: ["Taft Avenue", "Espana Boulevard", "Rizal Avenue", "Roxas Boulevard"],
      },
      {
        name: "Caloocan City",
        lat: 14.6571,
        lon: 120.9841,
        barangays: ["Bagong Silang", "Camarin", "Grace Park East", "Maypajo", "Sangandaan"],
        defaultStreets: ["Samson Road", "Rizal Avenue Extension", "Zabarte Road", "Purok 1"],
      },
    ],
  },
  {
    name: "Region I (Ilocos Region)",
    aliases: ["region i", "ilocos", "pangasinan", "la union", "ilocos norte", "ilocos sur"],
    cities: [
      {
        name: "City of San Fernando, La Union",
        lat: 16.6159,
        lon: 120.3209,
        barangays: ["Barangay I (Poblacion)", "Catbangen", "Lingsat", "Pagdalagan", "Sevilla"],
        defaultStreets: ["Manila North Road", "Quezon Avenue", "Ortega Highway", "Purok 1"],
      },
      {
        name: "Dagupan City, Pangasinan",
        lat: 16.0433,
        lon: 120.3333,
        barangays: ["Arellano Street", "Bonuan Gueset", "Calmay", "Pantal", "Tapuac"],
        defaultStreets: ["A.B. Fernandez Avenue", "Perez Boulevard", "Arellano Street", "Purok 1"],
      },
    ],
  },
  {
    name: "CAR (Cordillera Administrative Region)",
    aliases: ["cordillera", "car", "benguet", "baguio", "abra", "ifugao", "kalinga"],
    cities: [
      {
        name: "Baguio City, Benguet",
        lat: 16.4023,
        lon: 120.596,
        barangays: ["Camp 7", "Irisan", "Loakan Proper", "Mines View Park", "Session Road Area"],
        defaultStreets: ["Session Road", "Magsaysay Avenue", "Marcos Highway", "Naguilian Road"],
      },
    ],
  },
  {
    name: "Region II (Cagayan Valley)",
    aliases: ["region ii", "cagayan valley", "cagayan", "isabela", "nueva vizcaya", "quirino"],
    cities: [
      {
        name: "Tuguegarao City, Cagayan",
        lat: 17.6132,
        lon: 121.727,
        barangays: ["Annafunan East", "Caritan Centro", "Centro 1", "Pengue-Ruyu", "Ugac Norte"],
        defaultStreets: ["Bonifacio Street", "Rizal Street", "Maharlika Highway", "Purok 1"],
      },
    ],
  },
  {
    name: "Region IV-A (CALABARZON)",
    aliases: ["calabarzon", "region iv-a", "cavite", "laguna", "batangas", "rizal", "quezon"],
    cities: [
      {
        name: "City of Calamba, Laguna",
        lat: 14.2117,
        lon: 121.1653,
        barangays: ["Banlic", "Canlubang", "Halang", "Parian", "Poblacion I", "Real"],
        defaultStreets: ["National Highway", "Rizal Street", "Burgos Street", "Purok 1"],
      },
      {
        name: "Antipolo City, Rizal",
        lat: 14.5864,
        lon: 121.1753,
        barangays: ["Beverly Hills", "Cupang", "Dalig", "Dela Paz", "San Isidro", "San Roque"],
        defaultStreets: ["Marcos Highway", "Sumulong Highway", "Circumferential Road", "Purok 1"],
      },
      {
        name: "Dasmarinas City, Cavite",
        lat: 14.3294,
        lon: 120.9367,
        barangays: ["Burol Main", "Langkaan I", "Paliparan I", "Salawag", "Salitran I"],
        defaultStreets: ["Aguinaldo Highway", "Governor's Drive", "Camerino Avenue", "Purok 1"],
      },
    ],
  },
  {
    name: "MIMAROPA Region",
    aliases: ["mimaropa", "region iv-b", "mindoro", "marinduque", "romblon", "palawan"],
    cities: [
      {
        name: "Puerto Princesa City, Palawan",
        lat: 9.7392,
        lon: 118.7353,
        barangays: ["Bancao-Bancao", "San Miguel", "San Pedro", "Santa Monica", "Tiniguiban"],
        defaultStreets: ["Rizal Avenue", "Malvar Street", "North National Highway", "Purok 1"],
      },
    ],
  },
  {
    name: "Region V (Bicol Region)",
    aliases: ["region v", "bicol", "albay", "camarines", "sorsogon", "catanduanes", "masbate"],
    cities: [
      {
        name: "Legazpi City, Albay",
        lat: 13.1391,
        lon: 123.7438,
        barangays: ["Albay District", "Bagumbayan", "Daraga Junction", "Old Albay", "Rawis"],
        defaultStreets: ["Rizal Street", "Quezon Avenue", "Penaranda Street", "Purok 1"],
      },
    ],
  },
  {
    name: "Region VI (Western Visayas)",
    aliases: ["region vi", "western visayas", "iloilo", "aklan", "antique", "capiz", "guimaras"],
    cities: [
      {
        name: "Iloilo City, Iloilo",
        lat: 10.7202,
        lon: 122.5621,
        barangays: ["Arevalo", "Jaro", "La Paz", "Mandurriao", "Molo", "City Proper"],
        defaultStreets: ["Benigno Aquino Avenue", "JM Basa Street", "Luna Street", "Purok 1"],
      },
    ],
  },
  {
    name: "NIR (Negros Island Region)",
    aliases: ["negros island", "negros occidental", "negros oriental", "bacolod", "siquijor"],
    cities: [
      {
        name: "Bacolod City, Negros Occidental",
        lat: 10.6765,
        lon: 122.9509,
        barangays: ["Alijis", "Bata", "Estefania", "Mandalagan", "Taculing", "Villamonte"],
        defaultStreets: ["Lacson Street", "Araneta Avenue", "Burgos Street", "Purok 1"],
      },
    ],
  },
  {
    name: "Region VII (Central Visayas)",
    aliases: ["region vii", "central visayas", "cebu", "bohol"],
    cities: [
      {
        name: "Cebu City, Cebu",
        lat: 10.3157,
        lon: 123.8854,
        barangays: ["Banilad", "Guadalupe", "Lahug", "Mabolo", "Pardo", "Talamban"],
        defaultStreets: ["Osmena Boulevard", "Colon Street", "Gorordo Avenue", "Sitio Centro"],
      },
    ],
  },
  {
    name: "Region VIII (Eastern Visayas)",
    aliases: ["region viii", "eastern visayas", "leyte", "samar", "biliran", "tacloban"],
    cities: [
      {
        name: "Tacloban City, Leyte",
        lat: 11.2443,
        lon: 125.0038,
        barangays: ["Abucay", "Marasbaras", "Paterno", "Sagkahan", "San Jose"],
        defaultStreets: ["Rizal Avenue", "Real Street", "Justice Romualdez Street", "Purok 1"],
      },
    ],
  },
  {
    name: "Region IX (Zamboanga Peninsula)",
    aliases: ["region ix", "zamboanga", "basilan", "sulu", "tawi-tawi"],
    cities: [
      {
        name: "Zamboanga City",
        lat: 6.9214,
        lon: 122.079,
        barangays: ["Baliwasan", "Canelar", "Guiwan", "Putik", "Tetuan", "Tumaga"],
        defaultStreets: ["Mayor Jaldon Street", "Veterans Avenue", "Gov. Camins Avenue", "Purok 1"],
      },
    ],
  },
  {
    name: "Region X (Northern Mindanao)",
    aliases: ["region x", "northern mindanao", "misamis", "bukidnon", "lanao del norte", "camiguin"],
    cities: [
      {
        name: "Cagayan de Oro City, Misamis Oriental",
        lat: 8.4542,
        lon: 124.6319,
        barangays: ["Carmen", "Gusa", "Kauswagan", "Lapasan", "Macasandig", "Nazareth"],
        defaultStreets: ["Claro M. Recto Avenue", "J.R. Borja Street", "Mastersons Avenue", "Purok 1"],
      },
    ],
  },
  {
    name: "Region XI (Davao Region)",
    aliases: ["region xi", "davao", "compostela", "davao del sur", "davao del norte"],
    cities: [
      {
        name: "Davao City, Davao del Sur",
        lat: 7.1907,
        lon: 125.4553,
        barangays: ["Agdao", "Buhangin", "Matina", "Poblacion District", "Talomo", "Toril"],
        defaultStreets: ["J.P. Laurel Avenue", "Quirino Avenue", "McArthur Highway", "Purok 1"],
      },
    ],
  },
  {
    name: "Region XII (SOCCSKSARGEN)",
    aliases: ["region xii", "soccsksargen", "cotabato", "sarangani", "sultan kudarat", "general santos"],
    cities: [
      {
        name: "General Santos City, South Cotabato",
        lat: 6.1164,
        lon: 125.1716,
        barangays: ["Bula", "Calumpang", "Dadiangas East", "Fatima", "Lagao", "San Isidro"],
        defaultStreets: ["National Highway", "J. Catolico Sr. Avenue", "Pioneer Avenue", "Purok 1"],
      },
    ],
  },
  {
    name: "Region XIII (Caraga)",
    aliases: ["region xiii", "caraga", "agusan", "surigao", "dinagat", "butuan"],
    cities: [
      {
        name: "Butuan City, Agusan del Norte",
        lat: 8.9475,
        lon: 125.5406,
        barangays: ["Ambago", "Baan KM 3", "Libertad", "San Vicente", "Villa Kananga"],
        defaultStreets: ["J.C. Aquino Avenue", "Montilla Boulevard", "T. Calo Street", "Purok 1"],
      },
    ],
  },
  {
    name: "BARMM (Bangsamoro Autonomous Region)",
    aliases: ["barmm", "bangsamoro", "maguindanao", "lanao del sur", "marawi", "cotabato city"],
    cities: [
      {
        name: "Cotabato City",
        lat: 7.2236,
        lon: 124.2464,
        barangays: ["Bagua I", "Kalanganan I", "Poblacion I", "Rosary Heights I", "Tamontaka I"],
        defaultStreets: ["Sinsuat Avenue", "Makakua Street", "Don Rufino Alonzo Street", "Purok 1"],
      },
    ],
  },
];

function uniqueNonEmpty(items: readonly (string | undefined)[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of items) {
    const clean = item?.trim();
    if (clean && !seen.has(clean)) {
      seen.add(clean);
      out.push(clean);
    }
  }
  return out;
}

export function cleanBarangayName(raw?: string): string {
  if (!raw) return "";
  return raw
    .trim()
    .replace(/^(barangay|brgy\.?|bgy\.?)\s+/i, "")
    .trim();
}

export function normalizePhRegion(
  rawRegion?: string,
  rawProvince?: string,
  rawCity?: string
): string {
  const haystack = `${rawRegion ?? ""} ${rawProvince ?? ""} ${rawCity ?? ""}`.toLowerCase();
  if (!haystack.trim()) return DEFAULT_PH_ADDRESS.region;

  for (const region of PH_DIRECTORY) {
    if (region.name.toLowerCase() === haystack.trim()) return region.name;
    if (region.aliases.some((alias) => haystack.includes(alias))) {
      return region.name;
    }
  }

  return rawRegion?.trim() || DEFAULT_PH_ADDRESS.region;
}

export function getRegionOptions(extraRegions: readonly (string | undefined)[] = []): string[] {
  return uniqueNonEmpty([
    ...PH_DIRECTORY.map((r) => r.name),
    ...extraRegions,
  ]);
}

export function getCityOptions(
  region: string,
  extraCities: readonly (string | undefined)[] = []
): string[] {
  const foundRegion = PH_DIRECTORY.find(
    (r) => r.name.toLowerCase() === region.trim().toLowerCase()
  );
  const baseCities = foundRegion ? foundRegion.cities.map((c) => c.name) : [];
  return uniqueNonEmpty([...extraCities, ...baseCities]);
}

export function getBarangayOptions(
  region: string,
  city: string,
  extraBarangays: readonly (string | undefined)[] = []
): string[] {
  const foundRegion = PH_DIRECTORY.find(
    (r) => r.name.toLowerCase() === region.trim().toLowerCase()
  );
  const foundCity = foundRegion?.cities.find(
    (c) => c.name.toLowerCase() === city.trim().toLowerCase()
  );
  const baseBarangays = foundCity
    ? foundCity.barangays
    : foundRegion
      ? foundRegion.cities[0]?.barangays ?? []
      : RHU_MEYCAUAYAN_CONFIG.barangays;

  return uniqueNonEmpty([...extraBarangays, ...baseBarangays]);
}

export function getStreetOptions(
  region: string,
  city: string,
  barangay: string,
  extraStreets: readonly (string | undefined)[] = []
): string[] {
  const foundRegion = PH_DIRECTORY.find(
    (r) => r.name.toLowerCase() === region.trim().toLowerCase()
  );
  const foundCity = foundRegion?.cities.find(
    (c) => c.name.toLowerCase() === city.trim().toLowerCase()
  );
  const cleanBrgy = cleanBarangayName(barangay);
  const specific = foundCity?.streetsByBarangay?.[cleanBrgy];
  const baseStreets = specific ?? foundCity?.defaultStreets ?? DEFAULT_RURAL_STREETS;

  return uniqueNonEmpty([...extraStreets, ...baseStreets, ...DEFAULT_RURAL_STREETS]);
}

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const r = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return r * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function nearestFallbackLocation(
  latitude: number,
  longitude: number,
  accuracyMeters?: number
): DetectedUserLocation {
  let bestRegion = PH_DIRECTORY[0];
  let bestCity = PH_DIRECTORY[0].cities[0];
  let bestDistance = Number.POSITIVE_INFINITY;

  for (const region of PH_DIRECTORY) {
    for (const city of region.cities) {
      const dist = haversineKm(latitude, longitude, city.lat, city.lon);
      if (dist < bestDistance) {
        bestDistance = dist;
        bestRegion = region;
        bestCity = city;
      }
    }
  }

  const firstBarangay = bestCity.barangays[0] ?? "Poblacion";
  const firstStreet =
    bestCity.streetsByBarangay?.[firstBarangay]?.[0] ??
    bestCity.defaultStreets[0] ??
    "Poblacion Main Road";

  return {
    region: bestRegion.name,
    city: bestCity.name,
    barangay: firstBarangay,
    streetAddress: firstStreet,
    latitude,
    longitude,
    accuracyMeters,
    source: "offline-nearest",
    detectedAt: new Date().toISOString(),
  };
}
