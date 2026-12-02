import Dexie, { type EntityTable } from "dexie";
import {
  DEMO_VAULT_PASSPHRASE,
  type EncryptedField,
  encryptJson,
  makeCipherPreview,
} from "./crypto";
import {
  type BeneficiaryCategory,
  type ClaimStatus,
  type ClaimTranche,
  type EncounterPhiPayload,
  type PecwsEnvelope,
  RHU_MEYCAUAYAN_CONFIG,
  TRANCHE_1_AMOUNT_PHP,
  TRANCHE_2_AMOUNT_PHP,
  type ValidationIssue,
  type VisitType,
  buildEClaimsXml,
  buildPecwsEnvelope,
  makeValidPin,
  validateEncounterPhi,
} from "./philhealth-validator";

export type UserRole = "MHO_ADMIN" | "ENCODER" | "BHW" | "PATIENT";

export interface LocalUserRecord {
  id: string;
  fullName: string;
  email: string;
  role: UserRole;
  region?: string;
  city?: string;
  barangay: string;
  streetAddress?: string;
  philhealthPin?: string;
  passwordSalt: string;
  passwordHash: string;
  createdAt: string;
}

export interface EncounterRecord {
  id: string;
  claimNumber: string;
  facilityCode: string;
  facilityName: string;
  barangay: string;
  beneficiaryCategory: BeneficiaryCategory;
  visitType: VisitType;
  tranche: ClaimTranche;
  capitationAmountPhp: typeof TRANCHE_1_AMOUNT_PHP | typeof TRANCHE_2_AMOUNT_PHP;
  encounterDate: string;
  createdAt: string;
  updatedAt: string;
  status: ClaimStatus;
  validationPassed: boolean;
  validationErrors: ValidationIssue[];
  wasRectified: boolean;
  maskedNameCipher: string;
  maskedDiagnosisCipher: string;
  encryptedPhi: EncryptedField;
  pecwsEnvelope: PecwsEnvelope;
  philhealthTrackingNo?: string;
  syncedAt?: string;
  syncBackend?: "supabase" | "local-cloud-fallback";
}

export interface SyncOutboxItem {
  id: string;
  encounterId: string;
  claimNumber: string;
  queuedAt: string;
  attempts: number;
  lastError?: string;
  status: "PENDING" | "SYNCING" | "SYNCED" | "FAILED";
}

export interface AuditLogItem {
  id: string;
  timestamp: string;
  action: string;
  claimNumber?: string;
  actor: string;
  details: string;
}

export interface MockCloudClaim {
  claimNumber: string;
  facilityCode: string;
  tranche: ClaimTranche;
  capitationAmountPhp: number;
  status: "SUBMITTED" | "PAID";
  trackingNumber: string;
  envelope: PecwsEnvelope;
  receivedAt: string;
}

export class KonsultaSyncDB extends Dexie {
  encounters!: EntityTable<EncounterRecord, "id">;
  syncOutbox!: EntityTable<SyncOutboxItem, "id">;
  auditLogs!: EntityTable<AuditLogItem, "id">;
  mockCloudClaims!: EntityTable<MockCloudClaim, "claimNumber">;
  users!: EntityTable<LocalUserRecord, "id">;

  constructor() {
    super("KonsultaSyncDB_v1");
    this.version(1).stores({
      encounters: "id, claimNumber, status, tranche, encounterDate, createdAt",
      syncOutbox: "id, encounterId, claimNumber, status, queuedAt",
      auditLogs: "id, timestamp, action, claimNumber",
      mockCloudClaims: "claimNumber, status, receivedAt",
    });
    this.version(2).stores({
      encounters: "id, claimNumber, status, tranche, encounterDate, createdAt",
      syncOutbox: "id, encounterId, claimNumber, status, queuedAt",
      auditLogs: "id, timestamp, action, claimNumber",
      mockCloudClaims: "claimNumber, status, receivedAt",
      users: "id, &email, role, philhealthPin",
    });
  }
}

let dbInstance: KonsultaSyncDB | null = null;
let seedInFlightPromise: Promise<void> | null = null;

export function getDb(): KonsultaSyncDB | null {
  if (typeof window === "undefined") {
    return null;
  }
  if (!dbInstance) {
    dbInstance = new KonsultaSyncDB();
  }
  return dbInstance;
}

function generateId(prefix: string): string {
  if (
    typeof globalThis !== "undefined" &&
    typeof globalThis.crypto !== "undefined" &&
    typeof globalThis.crypto.randomUUID === "function"
  ) {
    return `${prefix}_${globalThis.crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export async function generateNextClaimNumber(): Promise<string> {
  const db = getDb();
  const baseSeq = 10;
  if (!db) {
    return `MEY-2026-00${baseSeq}`;
  }
  const count = await db.encounters.count();
  const seq = String(count + 1).padStart(4, "0");
  return `MEY-2026-${seq}`;
}

export async function buildEncryptedEncounterRecord(params: {
  id?: string;
  claimNumber: string;
  phi: EncounterPhiPayload;
  passphrase: string;
  statusOverride?: ClaimStatus;
  wasRectified?: boolean;
  philhealthTrackingNo?: string;
  createdAt?: string;
  syncedAt?: string;
  syncBackend?: "supabase" | "local-cloud-fallback";
}): Promise<EncounterRecord> {
  const {
    id,
    claimNumber,
    phi,
    passphrase,
    statusOverride,
    wasRectified = false,
    philhealthTrackingNo,
    createdAt,
    syncedAt,
    syncBackend,
  } = params;

  const nowIso = new Date().toISOString();
  const validation = validateEncounterPhi(phi);
  const status: ClaimStatus =
    statusOverride ?? (validation.valid ? "OFFLINE_QUEUED" : "VALIDATION_ERROR");

  const encryptedPhi = await encryptJson(phi, passphrase);
  const xml = buildEClaimsXml({
    claimNumber,
    facilityCode: RHU_MEYCAUAYAN_CONFIG.facilityCode,
    facilityName: RHU_MEYCAUAYAN_CONFIG.facilityName,
    phi,
  });
  const pecwsEnvelope = await buildPecwsEnvelope({
    xml,
    facilityCode: RHU_MEYCAUAYAN_CONFIG.facilityCode,
    claimNumber,
    passphrase,
  });

  return {
    id: id ?? generateId("enc"),
    claimNumber,
    facilityCode: RHU_MEYCAUAYAN_CONFIG.facilityCode,
    facilityName: RHU_MEYCAUAYAN_CONFIG.facilityName,
    barangay: phi.barangay,
    beneficiaryCategory: phi.beneficiaryCategory,
    visitType: phi.visitType,
    tranche: validation.tranche,
    capitationAmountPhp: validation.capitationAmountPhp,
    encounterDate: phi.encounterDate,
    createdAt: createdAt ?? nowIso,
    updatedAt: nowIso,
    status,
    validationPassed: validation.valid,
    validationErrors: validation.errors,
    wasRectified,
    maskedNameCipher: encryptedPhi.maskedPreview,
    maskedDiagnosisCipher: makeCipherPreview(pecwsEnvelope.doc, 8),
    encryptedPhi,
    pecwsEnvelope,
    philhealthTrackingNo,
    syncedAt,
    syncBackend,
  };
}

export async function createAndSaveOfflineEncounter(
  phi: EncounterPhiPayload,
  passphrase: string
): Promise<EncounterRecord> {
  const db = getDb();
  if (!db) {
    throw new Error("IndexedDB is only available in the browser.");
  }

  const claimNumber = await generateNextClaimNumber();
  const record = await buildEncryptedEncounterRecord({
    claimNumber,
    phi,
    passphrase,
  });

  await db.transaction(
    "rw",
    db.encounters,
    db.syncOutbox,
    db.auditLogs,
    async () => {
      await db.encounters.put(record);
      if (record.status === "OFFLINE_QUEUED") {
        await db.syncOutbox.put({
          id: generateId("outbox"),
          encounterId: record.id,
          claimNumber: record.claimNumber,
          queuedAt: record.createdAt,
          attempts: 0,
          status: "PENDING",
        });
      }
      await db.auditLogs.put({
        id: generateId("audit"),
        timestamp: record.createdAt,
        action:
          record.status === "OFFLINE_QUEUED"
            ? "OFFLINE_INTAKE_ENCRYPTED"
            : "OFFLINE_INTAKE_FLAGGED",
        claimNumber: record.claimNumber,
        actor: phi.attendingClinician,
        details:
          record.status === "OFFLINE_QUEUED"
            ? `Encrypted PHI (AES-256-GCM) and queued ${record.tranche} claim (${record.claimNumber}) to IndexedDB outbox.`
            : `Saved encrypted draft (${record.claimNumber}) with ${record.validationErrors.length} PhilHealth pre-submission flag(s).`,
      });
    }
  );

  return record;
}

export async function reencryptAndSaveEncounter(params: {
  existing: EncounterRecord;
  updatedPhi: EncounterPhiPayload;
  passphrase: string;
  wasRectified?: boolean;
  rectificationNotes?: string;
}): Promise<EncounterRecord> {
  const db = getDb();
  if (!db) {
    throw new Error("IndexedDB is only available in the browser.");
  }

  const {
    existing,
    updatedPhi,
    passphrase,
    wasRectified = true,
    rectificationNotes,
  } = params;

  const updatedRecord = await buildEncryptedEncounterRecord({
    id: existing.id,
    claimNumber: existing.claimNumber,
    phi: updatedPhi,
    passphrase,
    wasRectified: existing.wasRectified || wasRectified,
    createdAt: existing.createdAt,
  });

  await db.transaction(
    "rw",
    db.encounters,
    db.syncOutbox,
    db.auditLogs,
    async () => {
      await db.encounters.put(updatedRecord);

      if (updatedRecord.status === "OFFLINE_QUEUED") {
        const existingOutbox = await db.syncOutbox
          .where("encounterId")
          .equals(updatedRecord.id)
          .first();

        await db.syncOutbox.put({
          id: existingOutbox?.id ?? generateId("outbox"),
          encounterId: updatedRecord.id,
          claimNumber: updatedRecord.claimNumber,
          queuedAt: existingOutbox?.queuedAt ?? new Date().toISOString(),
          attempts: existingOutbox?.attempts ?? 0,
          status: "PENDING",
        });
      }

      await db.auditLogs.put({
        id: generateId("audit"),
        timestamp: new Date().toISOString(),
        action: updatedRecord.validationPassed
          ? "CLAIM_RECTIFIED_READY"
          : "CLAIM_UPDATED_STILL_FLAGGED",
        claimNumber: updatedRecord.claimNumber,
        actor: updatedPhi.attendingClinician,
        details:
          rectificationNotes ??
          (updatedRecord.validationPassed
            ? `Rectified ${updatedRecord.claimNumber} and re-encrypted eClaims 3.0 XML payload for PECWS dispatch.`
            : `Updated ${updatedRecord.claimNumber}; ${updatedRecord.validationErrors.length} issue(s) remaining.`),
      });
    }
  );

  return updatedRecord;
}

export async function markEncounterSynced(params: {
  encounterId: string;
  trackingNumber: string;
  receivedAt: string;
  syncBackend: "supabase" | "local-cloud-fallback";
}): Promise<void> {
  const db = getDb();
  if (!db) return;

  const encounter = await db.encounters.get(params.encounterId);
  if (!encounter) return;

  await db.transaction(
    "rw",
    db.encounters,
    db.syncOutbox,
    db.mockCloudClaims,
    db.auditLogs,
    async () => {
      await db.encounters.update(params.encounterId, {
        status: "SUBMITTED",
        philhealthTrackingNo: params.trackingNumber,
        syncedAt: params.receivedAt,
        syncBackend: params.syncBackend,
        updatedAt: new Date().toISOString(),
      });

      const outboxItems = await db.syncOutbox
        .where("encounterId")
        .equals(params.encounterId)
        .toArray();
      for (const item of outboxItems) {
        await db.syncOutbox.update(item.id, {
          status: "SYNCED",
          attempts: item.attempts + 1,
          lastError: undefined,
        });
      }

      await db.mockCloudClaims.put({
        claimNumber: encounter.claimNumber,
        facilityCode: encounter.facilityCode,
        tranche: encounter.tranche,
        capitationAmountPhp: encounter.capitationAmountPhp,
        status: "SUBMITTED",
        trackingNumber: params.trackingNumber,
        envelope: encounter.pecwsEnvelope,
        receivedAt: params.receivedAt,
      });

      await db.auditLogs.put({
        id: generateId("audit"),
        timestamp: params.receivedAt,
        action: "PECWS_TRANSMISSION_ACK",
        claimNumber: encounter.claimNumber,
        actor: "PECWS 3.0 Batch Engine",
        details: `Dispatched encrypted XML envelope via ${params.syncBackend === "supabase" ? "Supabase PostgreSQL" : "Local Cloud Mirror Fallback"}, Tracking ${params.trackingNumber}.`,
      });
    }
  );
}

export async function markSubmittedClaimsAsPaid(): Promise<number> {
  const db = getDb();
  if (!db) return 0;

  const submitted = await db.encounters
    .where("status")
    .equals("SUBMITTED")
    .toArray();

  if (submitted.length === 0) return 0;

  const nowIso = new Date().toISOString();
  await db.transaction(
    "rw",
    db.encounters,
    db.mockCloudClaims,
    db.auditLogs,
    async () => {
      for (const item of submitted) {
        await db.encounters.update(item.id, {
          status: "PAID",
          updatedAt: nowIso,
        });
        const cloudRow = await db.mockCloudClaims.get(item.claimNumber);
        if (cloudRow) {
          await db.mockCloudClaims.update(item.claimNumber, {
            status: "PAID",
          });
        }
      }
      await db.auditLogs.put({
        id: generateId("audit"),
        timestamp: nowIso,
        action: "PHILHEALTH_TRANCHE_SETTLED",
        actor: "PhilHealth ACR / Treasury",
        details: `Settled ${submitted.length} submitted eClaims 3.0 claim(s) to PAID status for RHU Meycauayan.`,
      });
    }
  );

  return submitted.length;
}

function daysAgoIso(days: number): string {
  const d = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  return d.toISOString();
}

export async function seedRhuMeycauayanDemo(
  passphrase: string = DEMO_VAULT_PASSPHRASE
): Promise<void> {
  const db = getDb();
  if (!db) return;

  const demoSpecs: Array<{
    id: string;
    claimNumber: string;
    phi: EncounterPhiPayload;
    status: ClaimStatus;
    trackingNo?: string;
    syncedAt?: string;
  }> = [
    {
      id: "enc_demo_01",
      claimNumber: "MEY-2026-0001",
      status: "PAID",
      trackingNo: "TRK-2026-MEY-8401",
      syncedAt: daysAgoIso(17),
      phi: {
        patientFullName: "Maria Clara Santos",
        patientBirthdate: "1978-05-14",
        patientSex: "Female",
        patientCivilStatus: "Married",
        patientContactNumber: "0917-412-8821",
        philhealthPin: makeValidPin("03", "194827561"),
        barangay: "Malhacan",
        beneficiaryCategory: "4Ps",
        visitType: "FPE",
        encounterDate: daysAgoIso(18),
        vitals: {
          systolicBp: 132,
          diastolicBp: 84,
          weightKg: 58.4,
          heightCm: 156,
          fastingBloodSugarMgDl: 98,
        },
        primaryDiagnosisCode: "I10",
        secondaryDiagnosisCode: "",
        orderedLabs: ["CBC", "UA", "FBS", "LIPID"],
        dispensedMedicines: ["LOSARTAN_50"],
        hasESOA: true,
        hasClaimSignatureForm: true,
        attendingClinician: "Dr. Rafael M. Alonzo, MD (MHO)",
      },
    },
    {
      id: "enc_demo_02",
      claimNumber: "MEY-2026-0002",
      status: "PAID",
      trackingNo: "TRK-2026-MEY-8402",
      syncedAt: daysAgoIso(11),
      phi: {
        patientFullName: "Josefa Villanueva Cruz",
        patientBirthdate: "1959-11-03",
        patientSex: "Female",
        patientCivilStatus: "Widowed",
        patientContactNumber: "0918-304-5519",
        philhealthPin: makeValidPin("03", "285719044"),
        barangay: "Calvario",
        beneficiaryCategory: "Senior Citizen",
        visitType: "FOLLOW_UP",
        encounterDate: daysAgoIso(12),
        vitals: {
          systolicBp: 138,
          diastolicBp: 86,
          weightKg: 61.0,
          heightCm: 154,
          fastingBloodSugarMgDl: 146,
        },
        primaryDiagnosisCode: "E11.9",
        secondaryDiagnosisCode: "E78.5",
        orderedLabs: ["FBS", "HBA1C", "CREAT", "LIPID"],
        dispensedMedicines: ["METFORMIN_500", "ATORVASTATIN_20", "AMLODIPINE_5"],
        hasESOA: true,
        hasClaimSignatureForm: true,
        attendingClinician: "Dr. Rafael M. Alonzo, MD (MHO)",
      },
    },
    {
      id: "enc_demo_03",
      claimNumber: "MEY-2026-0003",
      status: "SUBMITTED",
      trackingNo: "TRK-2026-MEY-8403",
      syncedAt: daysAgoIso(6),
      phi: {
        patientFullName: "Roberto Navarro Dela Cruz",
        patientBirthdate: "1986-02-22",
        patientSex: "Male",
        patientCivilStatus: "Single",
        patientContactNumber: "0926-771-2043",
        philhealthPin: makeValidPin("03", "390481127"),
        barangay: "Saluysoy",
        beneficiaryCategory: "Indigent",
        visitType: "FPE",
        encounterDate: daysAgoIso(7),
        vitals: {
          systolicBp: 118,
          diastolicBp: 76,
          weightKg: 66.5,
          heightCm: 168,
          fastingBloodSugarMgDl: 91,
        },
        primaryDiagnosisCode: "Z00.0",
        secondaryDiagnosisCode: "",
        orderedLabs: ["CBC", "UA", "FBS"],
        dispensedMedicines: [],
        hasESOA: true,
        hasClaimSignatureForm: true,
        attendingClinician: "Nurse Angelica T. Pascual, RN",
      },
    },
    {
      id: "enc_demo_04",
      claimNumber: "MEY-2026-0004",
      status: "OFFLINE_QUEUED",
      phi: {
        patientFullName: "Elena Bautista Mendoza",
        patientBirthdate: "1972-09-08",
        patientSex: "Female",
        patientCivilStatus: "Married",
        patientContactNumber: "0917-893-1140",
        philhealthPin: makeValidPin("03", "451902384"),
        barangay: "Bancal",
        beneficiaryCategory: "Formal",
        visitType: "FOLLOW_UP",
        encounterDate: daysAgoIso(2),
        vitals: {
          systolicBp: 144,
          diastolicBp: 90,
          weightKg: 63.2,
          heightCm: 159,
          fastingBloodSugarMgDl: 105,
        },
        primaryDiagnosisCode: "I10",
        secondaryDiagnosisCode: "E78.5",
        orderedLabs: ["LIPID", "ECG", "CREAT"],
        dispensedMedicines: ["LOSARTAN_50", "AMLODIPINE_5", "ATORVASTATIN_20"],
        hasESOA: true,
        hasClaimSignatureForm: true,
        attendingClinician: "Nurse Kristine Joy Ramos, RN (BHS Bancal)",
      },
    },
    {
      id: "enc_demo_05",
      claimNumber: "MEY-2026-0005",
      status: "OFFLINE_QUEUED",
      phi: {
        patientFullName: "Teresita Magbanua Soriano",
        patientBirthdate: "1961-04-27",
        patientSex: "Female",
        patientCivilStatus: "Married",
        patientContactNumber: "0919-615-3902",
        philhealthPin: makeValidPin("03", "512094831"),
        barangay: "Pandayan",
        beneficiaryCategory: "Senior Citizen",
        visitType: "FPE",
        encounterDate: daysAgoIso(1),
        vitals: {
          systolicBp: 124,
          diastolicBp: 78,
          weightKg: 54.8,
          heightCm: 152,
          fastingBloodSugarMgDl: 96,
        },
        primaryDiagnosisCode: "J06.9",
        secondaryDiagnosisCode: "",
        orderedLabs: ["CBC"],
        dispensedMedicines: ["AMOXICILLIN_500", "PARACETAMOL_500"],
        hasESOA: true,
        hasClaimSignatureForm: true,
        attendingClinician: "Midwife Marisol C. Dizon, RM (BHS Pandayan)",
      },
    },
    {
      id: "enc_demo_06",
      claimNumber: "MEY-2026-0006",
      status: "VALIDATION_ERROR",
      phi: {
        patientFullName: "Danilo P. Reyes",
        patientBirthdate: "1968-12-11",
        patientSex: "Male",
        patientCivilStatus: "Married",
        patientContactNumber: "0920-482-7731",
        philhealthPin: "03-41892014-7", // Intentional 11-digit defect for live fixing
        barangay: "Banga",
        beneficiaryCategory: "Indigent",
        visitType: "FOLLOW_UP",
        encounterDate: daysAgoIso(49), // 11 days left to file (Urgent)
        vitals: {
          systolicBp: 146,
          diastolicBp: null, // Intentional missing Diastolic BP defect
          weightKg: 71.0,
          heightCm: 169,
          fastingBloodSugarMgDl: 184,
        },
        primaryDiagnosisCode: "E11.4†/G63.2*", // Intentional unsplit dagger-asterisk defect
        secondaryDiagnosisCode: "",
        orderedLabs: ["FBS", "HBA1C"],
        dispensedMedicines: ["METFORMIN_500"],
        hasESOA: true,
        hasClaimSignatureForm: false, // Intentional missing CSF flag
        attendingClinician: "Nurse Kristine Joy Ramos, RN (BHS Banga)",
      },
    },
  ];

  const records = await Promise.all(
    demoSpecs.map((spec) =>
      buildEncryptedEncounterRecord({
        id: spec.id,
        claimNumber: spec.claimNumber,
        phi: spec.phi,
        passphrase,
        statusOverride: spec.status,
        philhealthTrackingNo: spec.trackingNo,
        createdAt: spec.phi.encounterDate,
        syncedAt: spec.syncedAt,
        syncBackend: spec.syncedAt ? "local-cloud-fallback" : undefined,
      })
    )
  );

  const outboxRows: SyncOutboxItem[] = records
    .filter((rec) => rec.status === "OFFLINE_QUEUED")
    .map((rec, idx) => ({
      id: `outbox_demo_0${idx + 1}`,
      encounterId: rec.id,
      claimNumber: rec.claimNumber,
      queuedAt: rec.createdAt,
      attempts: 0,
      status: "PENDING",
    }));

  const cloudRows: MockCloudClaim[] = records
    .filter((rec) => rec.status === "PAID" || rec.status === "SUBMITTED")
    .map((rec) => ({
      claimNumber: rec.claimNumber,
      facilityCode: rec.facilityCode,
      tranche: rec.tranche,
      capitationAmountPhp: rec.capitationAmountPhp,
      status: rec.status === "PAID" ? "PAID" : "SUBMITTED",
      trackingNumber: rec.philhealthTrackingNo ?? `TRK-2026-${rec.claimNumber}`,
      envelope: rec.pecwsEnvelope,
      receivedAt: rec.syncedAt ?? rec.createdAt,
    }));

  const auditRows: AuditLogItem[] = [
    {
      id: "audit_demo_01",
      timestamp: daysAgoIso(17),
      action: "PHILHEALTH_TRANCHE_SETTLED",
      claimNumber: "MEY-2026-0001",
      actor: "PhilHealth ACR / Treasury",
      details: "Paid Tranche 1 (₱680.00) for RHU Meycauayan FPE claim MEY-2026-0001.",
    },
    {
      id: "audit_demo_02",
      timestamp: daysAgoIso(11),
      action: "PHILHEALTH_TRANCHE_SETTLED",
      claimNumber: "MEY-2026-0002",
      actor: "PhilHealth ACR / Treasury",
      details: "Paid Tranche 2 (₱1,020.00) for Diabetes follow-up & maintenance meds MEY-2026-0002.",
    },
    {
      id: "audit_demo_03",
      timestamp: daysAgoIso(2),
      action: "OFFLINE_INTAKE_ENCRYPTED",
      claimNumber: "MEY-2026-0004",
      actor: "BHS Bancal Tablet #02",
      details: "Encrypted PHI locally (AES-256-GCM) during zero-internet barangay outreach.",
    },
    {
      id: "audit_demo_04",
      timestamp: daysAgoIso(1),
      action: "VALIDATION_GATE_INTERCEPTED",
      claimNumber: "MEY-2026-0006",
      actor: "eClaims 3.0 Pre-Flight Validator",
      details: "Flagged 4 preventable PhilHealth RTH defects on MEY-2026-0006 (₱1,020.00 at risk, 11 days left).",
    },
  ];

  await db.transaction(
    "rw",
    db.encounters,
    db.syncOutbox,
    db.mockCloudClaims,
    db.auditLogs,
    async () => {
      await db.encounters.clear();
      await db.syncOutbox.clear();
      await db.mockCloudClaims.clear();
      await db.auditLogs.clear();

      await db.encounters.bulkPut(records);
      await db.syncOutbox.bulkPut(outboxRows);
      await db.mockCloudClaims.bulkPut(cloudRows);
      await db.auditLogs.bulkPut(auditRows);
    }
  );
}

export async function ensureDemoSeeded(): Promise<void> {
  const db = getDb();
  if (!db) return;

  if (seedInFlightPromise) {
    await seedInFlightPromise;
    return;
  }

  seedInFlightPromise = (async () => {
    const existingCount = await db.encounters.count();
    if (existingCount === 0) {
      await seedRhuMeycauayanDemo(DEMO_VAULT_PASSPHRASE);
    }
  })();

  try {
    await seedInFlightPromise;
  } finally {
    seedInFlightPromise = null;
  }
}
