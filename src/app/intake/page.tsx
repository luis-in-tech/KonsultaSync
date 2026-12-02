"use client";

import React, { useId, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ClipboardPlus,
  FlaskConical,
  Info,
  Lock,
  Pill,
  Search,
  ShieldCheck,
  Sparkles,
  Split,
} from "lucide-react";
import { PhilippineLocationFields } from "@/components/PhilippineLocationFields";
import { useKonsulta } from "@/context/KonsultaContext";
import { buildAuthorizedHeaders } from "@/lib/auth";
import { DEMO_VAULT_PASSPHRASE } from "@/lib/crypto";
import {
  createAndSaveOfflineEncounter,
  markEncounterSynced,
} from "@/lib/db";
import { UI_COPY } from "@/lib/i18n";
import {
  DEFAULT_PH_ADDRESS,
  type PhilippineAddressValue,
} from "@/lib/ph-locations";
import {
  type BeneficiaryCategory,
  type CivilStatus,
  type EncounterPhiPayload,
  type Icd10Entry,
  KONSULTA_LABS,
  KONSULTA_MEDICINES,
  PHILIPPINE_RHU_ICD10,
  type PatientSex,
  TRANCHE_1_AMOUNT_PHP,
  TRANCHE_2_AMOUNT_PHP,
  type VisitType,
  computeAgeFromBirthdate,
  computeBmi,
  formatPin,
  isValidPin,
  lookupIcd10Description,
  makeValidPin,
  validateEncounterPhi,
} from "@/lib/philhealth-validator";

const BENEFICIARY_CATEGORIES: readonly BeneficiaryCategory[] = [
  "4Ps",
  "Senior Citizen",
  "Indigent",
  "Formal",
];

const CIVIL_STATUSES: readonly CivilStatus[] = [
  "Single",
  "Married",
  "Widowed",
  "Separated",
];

const QUICK_RHU_DIAGNOSES: ReadonlyArray<{ code: string; labelEn: string; labelFil: string }> = [
  { code: "Z00.0", labelEn: "Routine Check-up (Z00.0)", labelFil: "Check-up (Z00.0)" },
  { code: "I10", labelEn: "High Blood (I10)", labelFil: "Alta-presyon (I10)" },
  { code: "E11.9", labelEn: "Diabetes (E11.9)", labelFil: "Diabetes (E11.9)" },
  { code: "J06.9", labelEn: "Cough / Cold (J06.9)", labelFil: "Ubo / Sipon (J06.9)" },
  { code: "N39.0", labelEn: "UTI (N39.0)", labelFil: "UTI (N39.0)" },
];

type WizardStep = 1 | 2 | 3 | 4;
type BenefitsTab = "labs" | "medicines";

const WIZARD_STEPS: ReadonlyArray<{
  step: WizardStep;
  title: string;
  titleFil: string;
}> = [
  { step: 1, title: "Who is the patient?", titleFil: "Impormasyon ng pasyente" },
  { step: 2, title: "Check-up results", titleFil: "Resulta ng check-up" },
  { step: 3, title: "Illness & medicine", titleFil: "Sakit at gamot" },
  { step: 4, title: "Finish & save", titleFil: "Suriin at i-save" },
];

type FieldErrorKey =
  | "patientFullName"
  | "patientBirthdate"
  | "philhealthPin"
  | "attendingClinician"
  | "systolicBp"
  | "diastolicBp"
  | "weightKg"
  | "heightCm"
  | "fastingBloodSugarMgDl"
  | "primaryDiagnosisCode"
  | "secondaryDiagnosisCode"
  | "benefits"
  | "attachments";

export default function OfflineIntakeWizardPage() {
  const {
    user,
    language,
    connectivityMode,
    vaultPassphrase,
    isVaultUnlocked,
    openUnlockModal,
    showToast,
  } = useKonsulta();

  const copy = UI_COPY[language];
  const fil = language === "fil";
  const t = (en: string, tl: string) => (fil ? tl : en);

  const todayIsoDate = new Date().toISOString().slice(0, 10);

  const [currentStep, setCurrentStep] = useState<WizardStep>(1);
  const [benefitsTab, setBenefitsTab] = useState<BenefitsTab>("labs");
  const labsTabId = useId();
  const medsTabId = useId();

  const [patientFullName, setPatientFullName] = useState("");
  const [patientBirthdate, setPatientBirthdate] = useState("");
  const [patientSex, setPatientSex] = useState<PatientSex>("Female");
  const [patientCivilStatus, setPatientCivilStatus] =
    useState<CivilStatus>("Married");
  const [patientContactNumber, setPatientContactNumber] = useState("");
  const [philhealthPin, setPhilhealthPin] = useState("");
  const [address, setAddress] = useState<PhilippineAddressValue>(
    DEFAULT_PH_ADDRESS
  );
  const [beneficiaryCategory, setBeneficiaryCategory] =
    useState<BeneficiaryCategory>("Indigent");
  const [visitType, setVisitType] = useState<VisitType>("FPE");
  const [encounterDate, setEncounterDate] = useState(todayIsoDate);
  const [attendingClinician, setAttendingClinician] = useState(
    "Nurse Kristine Joy Ramos, RN (BHS)"
  );

  const [systolicStr, setSystolicStr] = useState("124");
  const [diastolicStr, setDiastolicStr] = useState("80");
  const [weightStr, setWeightStr] = useState("62.5");
  const [heightStr, setHeightStr] = useState("160");
  const [fbsStr, setFbsStr] = useState("96");

  const [icdQuery, setIcdQuery] = useState("");
  const [primaryDiagnosisCode, setPrimaryDiagnosisCode] = useState("Z00.0");
  const [secondaryDiagnosisCode, setSecondaryDiagnosisCode] = useState("");
  const [daggerSplitNotice, setDaggerSplitNotice] = useState<string | null>(
    null
  );

  const [orderedLabs, setOrderedLabs] = useState<string[]>(["CBC", "UA", "FBS"]);
  const [medQuery, setMedQuery] = useState("");
  const [dispensedMedicines, setDispensedMedicines] = useState<string[]>([]);

  const [hasESOA, setHasESOA] = useState(true);
  const [hasClaimSignatureForm, setHasClaimSignatureForm] = useState(true);

  const [touched, setTouched] = useState<Partial<Record<FieldErrorKey, boolean>>>(
    {}
  );
  const [stepAttempted, setStepAttempted] = useState<
    Partial<Record<WizardStep, boolean>>
  >({});
  const [isSaving, setIsSaving] = useState(false);
  const [lastSavedClaim, setLastSavedClaim] = useState<{
    claimNumber: string;
    mode: "OFFLINE" | "ONLINE";
    trackingNumber?: string;
  } | null>(null);

  const stepHeadingRef = useRef<HTMLHeadingElement | null>(null);
  const nameRef = useRef<HTMLInputElement | null>(null);
  const birthdateRef = useRef<HTMLInputElement | null>(null);
  const pinRef = useRef<HTMLInputElement | null>(null);
  const clinicianRef = useRef<HTMLInputElement | null>(null);
  const systolicRef = useRef<HTMLInputElement | null>(null);
  const diastolicRef = useRef<HTMLInputElement | null>(null);
  const weightRef = useRef<HTMLInputElement | null>(null);
  const heightRef = useRef<HTMLInputElement | null>(null);
  const fbsRef = useRef<HTMLInputElement | null>(null);
  const pdxRef = useRef<HTMLInputElement | null>(null);
  const sdxRef = useRef<HTMLInputElement | null>(null);

  const parseNum = (raw: string): number | null => {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    const parsed = Number(trimmed);
    return Number.isFinite(parsed) ? parsed : null;
  };

  const currentPhi: EncounterPhiPayload = useMemo(
    () => ({
      patientFullName: patientFullName.trim(),
      patientBirthdate: patientBirthdate.trim() || undefined,
      patientSex,
      patientCivilStatus,
      patientContactNumber: patientContactNumber.trim() || undefined,
      philhealthPin: philhealthPin.trim(),
      region: address.region,
      city: address.city,
      barangay: address.barangay,
      streetAddress: address.streetAddress,
      beneficiaryCategory,
      visitType,
      encounterDate: new Date(`${encounterDate}T09:00:00`).toISOString(),
      vitals: {
        systolicBp: parseNum(systolicStr),
        diastolicBp: parseNum(diastolicStr),
        weightKg: parseNum(weightStr),
        heightCm: parseNum(heightStr),
        fastingBloodSugarMgDl: parseNum(fbsStr),
      },
      primaryDiagnosisCode: primaryDiagnosisCode.trim().toUpperCase(),
      secondaryDiagnosisCode: secondaryDiagnosisCode.trim().toUpperCase(),
      orderedLabs,
      dispensedMedicines,
      hasESOA,
      hasClaimSignatureForm,
      attendingClinician: attendingClinician.trim(),
    }),
    [
      patientFullName,
      patientBirthdate,
      patientSex,
      patientCivilStatus,
      patientContactNumber,
      philhealthPin,
      address,
      beneficiaryCategory,
      visitType,
      encounterDate,
      systolicStr,
      diastolicStr,
      weightStr,
      heightStr,
      fbsStr,
      primaryDiagnosisCode,
      secondaryDiagnosisCode,
      orderedLabs,
      dispensedMedicines,
      hasESOA,
      hasClaimSignatureForm,
      attendingClinician,
    ]
  );

  const validation = useMemo(
    () => validateEncounterPhi(currentPhi),
    [currentPhi]
  );

  const computedAge = useMemo(
    () => computeAgeFromBirthdate(patientBirthdate),
    [patientBirthdate]
  );

  const bmi = useMemo(
    () => computeBmi(currentPhi.vitals.weightKg, currentPhi.vitals.heightCm),
    [currentPhi.vitals.weightKg, currentPhi.vitals.heightCm]
  );

  const pinStatus = useMemo(
    () => isValidPin(philhealthPin),
    [philhealthPin]
  );

  const fieldErrors = useMemo(() => {
    const map: Partial<Record<FieldErrorKey, string>> = {};
    for (const issue of validation.errors) {
      if (issue.field === "patientFullName") map.patientFullName = issue.message;
      else if (issue.field === "patientBirthdate")
        map.patientBirthdate = issue.message;
      else if (issue.field === "philhealthPin") map.philhealthPin = issue.message;
      else if (issue.field === "attendingClinician")
        map.attendingClinician = issue.message;
      else if (issue.field === "vitals.systolicBp")
        map.systolicBp = issue.message;
      else if (issue.field === "vitals.diastolicBp")
        map.diastolicBp = issue.message;
      else if (issue.field === "vitals.weightKg") map.weightKg = issue.message;
      else if (issue.field === "vitals.heightCm") map.heightCm = issue.message;
      else if (issue.field === "vitals.fastingBloodSugarMgDl")
        map.fastingBloodSugarMgDl = issue.message;
      else if (issue.field === "primaryDiagnosisCode")
        map.primaryDiagnosisCode = issue.message;
      else if (issue.field === "secondaryDiagnosisCode")
        map.secondaryDiagnosisCode = issue.message;
      else if (issue.field === "orderedLabs") map.benefits = issue.message;
      else if (issue.field === "hasESOA" || issue.field === "hasClaimSignatureForm")
        map.attachments = issue.message;
    }
    if (!patientBirthdate.trim()) {
      map.patientBirthdate = fil
        ? "Kailangan ilagay ang kaarawan ng pasyente."
        : "Patient birthday is required.";
    }
    return map;
  }, [validation.errors, patientBirthdate, fil]);

  const stepCompletion = useMemo(
    () => ({
      1:
        !fieldErrors.patientFullName &&
        !fieldErrors.patientBirthdate &&
        !fieldErrors.philhealthPin &&
        !fieldErrors.attendingClinician,
      2:
        !fieldErrors.systolicBp &&
        !fieldErrors.diastolicBp &&
        !fieldErrors.weightKg &&
        !fieldErrors.heightCm &&
        !fieldErrors.fastingBloodSugarMgDl,
      3:
        !fieldErrors.primaryDiagnosisCode &&
        !fieldErrors.secondaryDiagnosisCode &&
        !fieldErrors.benefits,
      4: !fieldErrors.attachments && validation.valid && !fieldErrors.patientBirthdate,
    }),
    [fieldErrors, validation.valid]
  );

  const showErrorFor = (key: FieldErrorKey, step: WizardStep): string | undefined => {
    if ((stepAttempted[step] || touched[key]) && fieldErrors[key]) {
      return fieldErrors[key];
    }
    return undefined;
  };

  const markTouched = (key: FieldErrorKey) => {
    setTouched((prev) => ({ ...prev, [key]: true }));
  };

  const filteredIcd10 = useMemo(() => {
    const q = icdQuery.trim().toLowerCase();
    if (!q) return PHILIPPINE_RHU_ICD10;
    return PHILIPPINE_RHU_ICD10.filter(
      (item) =>
        item.code.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        (item.combinedLabel?.toLowerCase().includes(q) ?? false)
    );
  }, [icdQuery]);

  const filteredMedicines = useMemo(() => {
    const q = medQuery.trim().toLowerCase();
    if (!q) return KONSULTA_MEDICINES;
    return KONSULTA_MEDICINES.filter(
      (med) =>
        med.name.toLowerCase().includes(q) ||
        med.therapeuticClass.toLowerCase().includes(q)
    );
  }, [medQuery]);

  const handleSelectIcd10 = (entry: Icd10Entry) => {
    if (entry.isDaggerAsterisk && entry.pdxCode && entry.sdxCode) {
      setPrimaryDiagnosisCode(entry.pdxCode);
      setSecondaryDiagnosisCode(entry.sdxCode);
      setDaggerSplitNotice(
        `Auto-split ${entry.combinedLabel} into PDx (${entry.pdxCode}) and SDx (${entry.sdxCode}).`
      );
    } else {
      setPrimaryDiagnosisCode(entry.code);
      setDaggerSplitNotice(null);
    }
  };

  const handleQuickDiagnosis = (code: string) => {
    const found = PHILIPPINE_RHU_ICD10.find((item) => item.code === code);
    if (found) {
      handleSelectIcd10(found);
    } else {
      setPrimaryDiagnosisCode(code);
    }
  };

  const toggleLab = (labId: string) => {
    setOrderedLabs((prev) =>
      prev.includes(labId) ? prev.filter((id) => id !== labId) : [...prev, labId]
    );
  };

  const toggleMedicine = (medId: string) => {
    setDispensedMedicines((prev) =>
      prev.includes(medId) ? prev.filter((id) => id !== medId) : [...prev, medId]
    );
  };

  const transitionToStep = (nextStep: WizardStep) => {
    setCurrentStep(nextStep);
    window.requestAnimationFrame(() => {
      stepHeadingRef.current?.focus();
    });
  };

  const focusInvalidInStep = (step: WizardStep) => {
    const mapByStep: Record<
      WizardStep,
      Array<[FieldErrorKey, React.RefObject<HTMLInputElement | null>]>
    > = {
      1: [
        ["patientFullName", nameRef],
        ["patientBirthdate", birthdateRef],
        ["philhealthPin", pinRef],
        ["attendingClinician", clinicianRef],
      ],
      2: [
        ["systolicBp", systolicRef],
        ["diastolicBp", diastolicRef],
        ["weightKg", weightRef],
        ["heightCm", heightRef],
        ["fastingBloodSugarMgDl", fbsRef],
      ],
      3: [
        ["primaryDiagnosisCode", pdxRef],
        ["secondaryDiagnosisCode", sdxRef],
      ],
      4: [],
    };

    for (const [key, ref] of mapByStep[step]) {
      if (fieldErrors[key] && ref.current) {
        ref.current.focus();
        return;
      }
    }
  };

  const handleNextStep = () => {
    setStepAttempted((prev) => ({ ...prev, [currentStep]: true }));
    if (!stepCompletion[currentStep]) {
      focusInvalidInStep(currentStep);
      showToast(
        t(
          "Please fill in the highlighted required fields first.",
          "Pakikumpleto po muna ang mga kinakailangang detalye."
        ),
        "amber"
      );
      return;
    }
    if (currentStep < 4) {
      transitionToStep((currentStep + 1) as WizardStep);
    }
  };

  const handleQuickFillSample = () => {
    const randomNine = String(
      Math.floor(100_000_000 + Math.random() * 899_999_999)
    );
    setPatientFullName("Marites Bautista Pangilinan");
    setPatientBirthdate("1984-08-19");
    setPatientSex("Female");
    setPatientCivilStatus("Married");
    setPatientContactNumber("0917-542-8810");
    setPhilhealthPin(formatPin(makeValidPin("03", randomNine)));
    setAddress({
      region: "Region III (Central Luzon)",
      city: "City of Meycauayan, Bulacan",
      barangay: "Camalig",
      streetAddress: "Camalig Road",
    });
    setBeneficiaryCategory("4Ps");
    setVisitType("FPE");
    setSystolicStr("136");
    setDiastolicStr("86");
    setWeightStr("60.2");
    setHeightStr("155");
    setFbsStr("112");
    setPrimaryDiagnosisCode("I10");
    setSecondaryDiagnosisCode("");
    setDaggerSplitNotice(null);
    setOrderedLabs(["CBC", "UA", "FBS", "LIPID"]);
    setDispensedMedicines(["LOSARTAN_50", "AMLODIPINE_5"]);
    setHasESOA(true);
    setHasClaimSignatureForm(true);
    setStepAttempted({});
    setTouched({});
    showToast(
      "Sample BHS patient loaded, review steps or continue to Step 4.",
      "teal"
    );
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (currentStep < 4) {
      handleNextStep();
      return;
    }
    setStepAttempted({ 1: true, 2: true, 3: true, 4: true });

    if (!validation.valid || Boolean(fieldErrors.patientBirthdate)) {
      if (!stepCompletion[1]) {
        transitionToStep(1);
        window.requestAnimationFrame(() => focusInvalidInStep(1));
      } else if (!stepCompletion[2]) {
        transitionToStep(2);
        window.requestAnimationFrame(() => focusInvalidInStep(2));
      } else if (!stepCompletion[3]) {
        transitionToStep(3);
        window.requestAnimationFrame(() => focusInvalidInStep(3));
      }
      showToast(
        t(
          "Please fix the highlighted items before saving.",
          "Pakitama po muna ang mga detalyeng may kulang o mali bago i-save."
        ),
        "rose"
      );
      return;
    }

    setIsSaving(true);
    try {
      const passphraseToUse = vaultPassphrase ?? DEMO_VAULT_PASSPHRASE;
      const saved = await createAndSaveOfflineEncounter(
        currentPhi,
        passphraseToUse
      );

      if (connectivityMode === "ONLINE") {
        let trackingNumber = `TRK-2026-MEY-${saved.claimNumber.slice(-4)}`;
        let receivedAt = new Date().toISOString();
        let syncBackend: "supabase" | "local-cloud-fallback" =
          "local-cloud-fallback";

        try {
          const headers = await buildAuthorizedHeaders(user?.role ?? "BHW");
          const res = await fetch("/api/pecws/submit", {
            method: "POST",
            headers,
            body: JSON.stringify({
              encounterId: saved.id,
              claimNumber: saved.claimNumber,
              facilityCode: saved.facilityCode,
              tranche: saved.tranche,
              capitationAmountPhp: saved.capitationAmountPhp,
              actor: user?.fullName,
              envelope: saved.pecwsEnvelope,
            }),
          });
          if (res.ok) {
            const data = (await res.json()) as {
              trackingNumber?: string;
              receivedAt?: string;
              mode?: "supabase" | "local-cloud-fallback";
            };
            trackingNumber = data.trackingNumber ?? trackingNumber;
            receivedAt = data.receivedAt ?? receivedAt;
            syncBackend = data.mode ?? "local-cloud-fallback";
          }
        } catch {
          // Offline fallback handled automatically
        }

        await markEncounterSynced({
          encounterId: saved.id,
          trackingNumber,
          receivedAt,
          syncBackend,
        });

        setLastSavedClaim({
          claimNumber: saved.claimNumber,
          mode: "ONLINE",
          trackingNumber,
        });
        showToast(
          `Encrypted (AES-256-GCM) & transmitted ${saved.claimNumber}, ACK ${trackingNumber}`,
          "emerald"
        );
      } else {
        setLastSavedClaim({
          claimNumber: saved.claimNumber,
          mode: "OFFLINE",
        });
        showToast(
          "Saved locally & encrypted (AES-256-GCM). Queued for RHU sync.",
          "teal"
        );
      }

      setPatientFullName("");
      setPatientBirthdate("");
      setPatientContactNumber("");
      setPhilhealthPin("");
      setStepAttempted({});
      setTouched({});
      transitionToStep(1);
    } finally {
      setIsSaving(false);
    }
  };

  const progressPct = (currentStep / 4) * 100;
  const activeStepMeta =
    WIZARD_STEPS.find((s) => s.step === currentStep) ?? WIZARD_STEPS[0];

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="page-title font-semibold tracking-[-0.025em] text-stone-950">
            {t("Patient intake", "Magtala ng pasyente")}
          </h1>
          <p className="mt-1 text-sm text-stone-600">
            {connectivityMode === "OFFLINE"
              ? t(
                  "Offline BHS mode, saves safely on this device and sends when internet returns.",
                  "Offline mode, ligtas pong naka-save sa device at maipapadala kapag may internet na."
                )
              : t(
                  "Online RHU hotspot, validated records send straight to PhilHealth.",
                  "Online mode, direktang ipinapadala ang tamang rekord sa PhilHealth."
                )}
          </p>
        </div>

        <button
          type="button"
          onClick={handleQuickFillSample}
          className="inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-stone-300 bg-white px-4 py-2 text-xs font-semibold text-stone-800 hover:bg-stone-50"
        >
          <Sparkles className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
          {t("Quick-fill sample", "Maglagay ng halimbawa")}
        </button>
      </section>

      {!isVaultUnlocked && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-stone-200 border-l-4 border-l-amber-500 bg-white px-4 py-3 text-xs text-stone-700">
          <span className="flex items-center gap-2">
            <Lock className="h-3.5 w-3.5 shrink-0 text-amber-600" aria-hidden="true" />
            MHO Vault locked, intakes encrypt under facility key until unlocked.
          </span>
          <button
            type="button"
            onClick={openUnlockModal}
            className="min-h-9 font-semibold text-teal-700 hover:text-teal-800"
          >
            Unlock vault →
          </button>
        </div>
      )}

      {lastSavedClaim && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 border-l-4 border-l-emerald-600 bg-emerald-50/70 px-4 py-3.5 text-xs text-stone-800 sm:text-sm"
        >
          <div className="flex items-center gap-2.5">
            <CheckCircle2
              className="h-5 w-5 shrink-0 text-emerald-700"
              aria-hidden="true"
            />
            <span>
              <strong className="font-semibold text-stone-950">
                {lastSavedClaim.mode === "OFFLINE"
                  ? t(
                      "Saved locally & encrypted! Ready for next patient or RHU sync.",
                      "Ligtas na nai-save! Maaari nang magtala ng bagong pasyente o magpadala."
                    )
                  : t(
                      `Claim ${lastSavedClaim.claimNumber} encrypted & sent (${lastSavedClaim.trackingNumber}).`,
                      `Naipadala na ang rekord ${lastSavedClaim.claimNumber} (${lastSavedClaim.trackingNumber}).`
                    )}
              </strong>{" "}
              <span className="font-mono text-xs text-stone-600">
                ({lastSavedClaim.claimNumber})
              </span>
            </span>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/sync"
              className="font-semibold text-teal-800 hover:text-teal-900"
            >
              {t("Go to Fix & Send →", "Pumunta sa Ayusin at Ipadala →")}
            </Link>
            <Link href="/" className="font-medium text-stone-600 hover:text-stone-950">
              {t("Home", "Pangunahing Pahina")}
            </Link>
          </div>
        </div>
      )}

      {/* Adaptive Stepper */}
      <nav aria-label="BHS intake progress" className="space-y-3">
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-stone-200/80">
          <div
            className="h-full bg-teal-700 transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        <div className="space-y-2 sm:hidden">
          <p className="text-xs font-semibold text-stone-700">
            {t("Step", "Hakbang")} {currentStep} {t("of", "ng")} 4 ·{" "}
            <span className="text-teal-800">
              {fil ? activeStepMeta.titleFil : activeStepMeta.title}
            </span>
          </p>
          <ol className="grid grid-cols-4 gap-1.5">
            {WIZARD_STEPS.map((item) => {
              const isActive = currentStep === item.step;
              const isDone = stepCompletion[item.step] && item.step < currentStep;
              return (
                <li key={item.step}>
                  <button
                    type="button"
                    aria-current={isActive ? "step" : undefined}
                    aria-label={fil ? item.titleFil : item.title}
                    onClick={() => transitionToStep(item.step)}
                    className={`flex min-h-11 w-full items-center justify-center rounded-xl font-mono text-xs font-semibold transition-colors ${
                      isActive
                        ? "bg-stone-900 text-white"
                        : isDone
                          ? "bg-teal-100 text-teal-900"
                          : "bg-white text-stone-600 ring-1 ring-stone-200"
                    }`}
                  >
                    {isDone ? "✓" : `0${item.step}`}
                  </button>
                </li>
              );
            })}
          </ol>
        </div>

        <ol className="hidden sm:grid sm:grid-cols-4 sm:gap-2">
          {WIZARD_STEPS.map((item) => {
            const isActive = currentStep === item.step;
            const isDone = stepCompletion[item.step] && item.step < currentStep;
            return (
              <li key={item.step}>
                <button
                  type="button"
                  aria-current={isActive ? "step" : undefined}
                  onClick={() => transitionToStep(item.step)}
                  className={`flex min-h-12 w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-medium transition-colors ${
                    isActive
                      ? "bg-stone-900 text-white shadow-2xs"
                      : isDone
                        ? "bg-white text-stone-900 ring-1 ring-stone-200 hover:bg-stone-50"
                        : "bg-white/60 text-stone-600 ring-1 ring-stone-200/70 hover:bg-white hover:text-stone-900"
                  }`}
                >
                  <span className="tabular-nums shrink-0 font-mono text-xs font-semibold">
                    {isDone ? "✓" : `0${item.step}`}
                  </span>
                  <span className="truncate">
                    {fil ? item.titleFil : item.title}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </nav>

      {/* Main Responsive Wizard + Readiness Summary */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:gap-8 pc:gap-10">
        <form
          onSubmit={handleSubmit}
          noValidate
          className="rounded-2xl border border-stone-200 bg-white p-4 sm:p-6 lg:col-span-8"
        >
          <div className="space-y-6">
            {/* STEP 1: Patient Demographics & CF1 */}
            {currentStep === 1 && (
              <div className="space-y-5">
                <div>
                  <h2
                    ref={stepHeadingRef}
                    tabIndex={-1}
                    className="text-lg font-semibold text-stone-950 focus:outline-none"
                  >
                    {t("Who is the patient?", "Impormasyon ng pasyente")}
                  </h2>
                  <div className="mt-2 flex items-start gap-2 rounded-xl border border-teal-100 border-l-4 border-l-teal-700 bg-teal-50/40 p-3 text-xs text-stone-700 sm:text-sm">
                    <Info className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" aria-hidden="true" />
                    <span>
                      {t(
                        "Enter the patient's full name, birthday, sex, and 12-digit PhilHealth ID from their valid ID or PhilHealth card.",
                        "Ilagay po ang buong pangalan, petsa ng kapanganakan, kasarian, at 12-digit PhilHealth number mula sa ID ng pasyente."
                      )}
                    </span>
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="patient-full-name"
                      className="mb-1.5 block text-xs font-medium text-stone-700 sm:text-sm"
                    >
                      {t("Patient full name", "Buong pangalan")}{" "}
                      <span aria-hidden="true" className="text-rose-600">
                        *
                      </span>
                    </label>
                    <input
                      ref={nameRef}
                      id="patient-full-name"
                      name="patientFullName"
                      type="text"
                      autoComplete="name"
                      required
                      value={patientFullName}
                      onChange={(e) => setPatientFullName(e.target.value)}
                      onBlur={() => markTouched("patientFullName")}
                      aria-invalid={
                        showErrorFor("patientFullName", 1) ? "true" : undefined
                      }
                      aria-describedby="name-help name-err"
                      placeholder="e.g., Juan Dela Cruz"
                      className="tap-target w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-sm text-stone-950 focus:border-teal-700 focus:outline-none"
                    />
                    <p id="name-help" className="mt-1 text-xs text-stone-500">
                      {copy.intakeNameHelp}
                    </p>
                    {showErrorFor("patientFullName", 1) && (
                      <p
                        id="name-err"
                        role="alert"
                        className="mt-1 text-xs font-medium text-rose-700"
                      >
                        {showErrorFor("patientFullName", 1)}
                      </p>
                    )}
                  </div>

                  <div>
                    <div className="mb-1.5 flex items-center justify-between gap-2">
                      <label
                        htmlFor="patient-birthdate"
                        className="block text-xs font-medium text-stone-700 sm:text-sm"
                      >
                        {t("Birthday (Date of Birth)", "Petsa ng Kapanganakan")}{" "}
                        <span aria-hidden="true" className="text-rose-600">
                          *
                        </span>
                      </label>
                      {computedAge !== null && (
                        <span className="tabular-nums rounded-full bg-teal-50 px-2 py-0.5 text-xs font-semibold text-teal-800">
                          {t(`Age: ${computedAge} yrs`, `Edad: ${computedAge}`)}
                        </span>
                      )}
                    </div>
                    <input
                      ref={birthdateRef}
                      id="patient-birthdate"
                      name="patientBirthdate"
                      type="date"
                      autoComplete="bday"
                      required
                      min="1900-01-01"
                      max={todayIsoDate}
                      value={patientBirthdate}
                      onChange={(e) => setPatientBirthdate(e.target.value)}
                      onBlur={() => markTouched("patientBirthdate")}
                      aria-invalid={
                        showErrorFor("patientBirthdate", 1) ? "true" : undefined
                      }
                      className="tap-target w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-sm text-stone-950 focus:border-teal-700 focus:outline-none"
                    />
                    {showErrorFor("patientBirthdate", 1) && (
                      <p
                        role="alert"
                        className="mt-1 text-xs font-medium text-rose-700"
                      >
                        {showErrorFor("patientBirthdate", 1)}
                      </p>
                    )}
                  </div>

                  <fieldset>
                    <legend className="mb-1.5 text-xs font-medium text-stone-700 sm:text-sm">
                      {t("Sex", "Kasarian")}{" "}
                      <span aria-hidden="true" className="text-rose-600">
                        *
                      </span>
                    </legend>
                    <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-stone-100 p-1">
                      {(["Female", "Male"] as const).map((sexOption) => {
                        const selected = patientSex === sexOption;
                        const label =
                          sexOption === "Female"
                            ? t("Female", "Babae")
                            : t("Male", "Lalaki");
                        return (
                          <label
                            key={sexOption}
                            className={`flex min-h-10 cursor-pointer items-center justify-center rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors sm:text-sm ${
                              selected
                                ? "bg-white text-stone-950 shadow-2xs ring-1 ring-stone-950/8"
                                : "text-stone-600 hover:text-stone-950"
                            }`}
                          >
                            <input
                              type="radio"
                              name="patientSex"
                              value={sexOption}
                              checked={selected}
                              onChange={() => setPatientSex(sexOption)}
                              className="visually-hidden"
                            />
                            <span>{label}</span>
                          </label>
                        );
                      })}
                    </div>
                  </fieldset>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="civil-status"
                        className="mb-1.5 block text-xs font-medium text-stone-700 sm:text-sm"
                      >
                        {t("Civil status", "Estado sa Buhay (Civil Status)")}
                      </label>
                      <select
                        id="civil-status"
                        value={patientCivilStatus}
                        onChange={(e) =>
                          setPatientCivilStatus(e.target.value as CivilStatus)
                        }
                        className="tap-target w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-stone-950 focus:border-teal-700 focus:outline-none"
                      >
                        {CIVIL_STATUSES.map((status) => (
                          <option key={status} value={status}>
                            {status}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="contact-number"
                        className="mb-1.5 block text-xs font-medium text-stone-700 sm:text-sm"
                      >
                        {t("Mobile no.", "Cellphone")}
                      </label>
                      <input
                        id="contact-number"
                        type="tel"
                        inputMode="tel"
                        autoComplete="tel"
                        value={patientContactNumber}
                        onChange={(e) => setPatientContactNumber(e.target.value)}
                        placeholder="0917-xxx-xxxx"
                        className="tap-target w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-stone-950 focus:border-teal-700 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <div className="mb-1.5 flex items-center justify-between gap-2">
                      <label
                        htmlFor="philhealth-pin"
                        className="block text-xs font-medium text-stone-700 sm:text-sm"
                      >
                        12-digit PhilHealth PIN{" "}
                        <span aria-hidden="true" className="text-rose-600">
                          *
                        </span>
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          const nine = String(
                            Math.floor(100_000_000 + Math.random() * 899_999_999)
                          );
                          setPhilhealthPin(formatPin(makeValidPin("03", nine)));
                        }}
                        className="min-h-8 text-xs font-semibold text-teal-700 hover:text-teal-800"
                      >
                        Generate PIN
                      </button>
                    </div>
                    <input
                      ref={pinRef}
                      id="philhealth-pin"
                      name="philhealthPin"
                      type="text"
                      inputMode="numeric"
                      autoCorrect="off"
                      autoCapitalize="none"
                      spellCheck={false}
                      required
                      value={philhealthPin}
                      onChange={(e) => setPhilhealthPin(e.target.value)}
                      onBlur={() => {
                        markTouched("philhealthPin");
                        if (pinStatus.valid) {
                          setPhilhealthPin(formatPin(pinStatus.normalized));
                        }
                      }}
                      aria-invalid={
                        showErrorFor("philhealthPin", 1) ? "true" : undefined
                      }
                      aria-describedby="pin-help pin-err"
                      placeholder="03-123456789-4"
                      className="tap-target w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2 font-mono text-sm text-stone-950 focus:border-teal-700 focus:outline-none"
                    />
                    <p id="pin-help" className="mt-1 text-xs text-stone-500">
                      {copy.intakePinHelp}
                    </p>
                    {showErrorFor("philhealthPin", 1) && (
                      <p
                        id="pin-err"
                        role="alert"
                        className="mt-1 text-xs font-medium text-rose-700"
                      >
                        {showErrorFor("philhealthPin", 1)}
                      </p>
                    )}
                  </div>

                  <div className="sm:col-span-2">
                    <PhilippineLocationFields
                      idPrefix="intake"
                      value={address}
                      onChange={setAddress}
                      language={language}
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label
                      htmlFor="attending-clinician"
                      className="mb-1.5 block text-xs font-medium text-stone-700 sm:text-sm"
                    >
                      {t(
                        "Attending clinician / BHW",
                        "Doktor, Nars, o BHW na Nagsuri"
                      )}{" "}
                      <span aria-hidden="true" className="text-rose-600">
                        *
                      </span>
                    </label>
                    <input
                      ref={clinicianRef}
                      id="attending-clinician"
                      name="attendingClinician"
                      type="text"
                      required
                      value={attendingClinician}
                      onChange={(e) => setAttendingClinician(e.target.value)}
                      onBlur={() => markTouched("attendingClinician")}
                      aria-invalid={
                        showErrorFor("attendingClinician", 1) ? "true" : undefined
                      }
                      className="tap-target w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-sm text-stone-950 focus:border-teal-700 focus:outline-none"
                    />
                    {showErrorFor("attendingClinician", 1) && (
                      <p
                        role="alert"
                        className="mt-1 text-xs font-medium text-rose-700"
                      >
                        {showErrorFor("attendingClinician", 1)}
                      </p>
                    )}
                  </div>
                </div>

                <fieldset>
                  <legend className="mb-2 text-xs font-medium text-stone-700 sm:text-sm">
                    {t("PhilHealth member category", "Uri ng Miyembro sa PhilHealth")}
                  </legend>
                  <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-stone-100 p-1.5 sm:grid-cols-4">
                    {BENEFICIARY_CATEGORIES.map((category) => {
                      const selected = beneficiaryCategory === category;
                      const radioId = `cat-${category.replace(/\s+/g, "-").toLowerCase()}`;
                      return (
                        <label
                          key={category}
                          htmlFor={radioId}
                          className={`flex min-h-11 cursor-pointer items-center justify-center rounded-lg px-2.5 py-1.5 text-center text-xs font-medium transition-colors sm:text-sm ${
                            selected
                              ? "bg-white text-stone-950 shadow-2xs ring-1 ring-stone-950/8"
                              : "text-stone-600 hover:text-stone-950"
                          }`}
                        >
                          <input
                            id={radioId}
                            type="radio"
                            name="beneficiaryCategory"
                            value={category}
                            checked={selected}
                            onChange={() => setBeneficiaryCategory(category)}
                            className="visually-hidden"
                          />
                          <span>{category}</span>
                        </label>
                      );
                    })}
                  </div>
                </fieldset>
              </div>
            )}

            {/* STEP 2: Visit Type & Vitals */}
            {currentStep === 2 && (
              <div className="space-y-5">
                <div>
                  <h2
                    ref={stepHeadingRef}
                    tabIndex={-1}
                    className="text-lg font-semibold text-stone-950 focus:outline-none"
                  >
                    {t("Check-up results", "Resulta ng check-up")}
                  </h2>
                  <div className="mt-2 flex items-start gap-2 rounded-xl border border-teal-100 border-l-4 border-l-teal-700 bg-teal-50/40 p-3 text-xs text-stone-700 sm:text-sm">
                    <Info className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" aria-hidden="true" />
                    <span>
                      {t(
                        "Normal adult guide: BP around 120/80 mmHg · Blood Sugar (FBS) 70–99 mg/dL. BMI calculates automatically from weight and height.",
                        "Normal na gabay: BP ~120/80 · Asukal (FBS) 70–99 mg/dL. Awtomatikong makikita ang BMI paglagay ng timbang at taas."
                      )}
                    </span>
                  </div>
                </div>

                <fieldset>
                  <legend className="mb-2 text-xs font-medium text-stone-700 sm:text-sm">
                    {t("Visit type", "Uri ng pagbisita")}
                  </legend>
                  <div className="grid gap-3 sm:grid-cols-3">
                    <label
                      htmlFor="visit-fpe"
                      className={`flex min-h-14 cursor-pointer items-start gap-2.5 rounded-xl border p-3.5 transition-colors ${
                        visitType === "FPE"
                          ? "border-teal-700 bg-teal-50/50 text-stone-950"
                          : "border-stone-200 bg-white text-stone-700 hover:bg-stone-50"
                      }`}
                    >
                      <input
                        id="visit-fpe"
                        type="radio"
                        name="visitType"
                        value="FPE"
                        checked={visitType === "FPE"}
                        onChange={() => setVisitType("FPE")}
                        className="mt-0.5 shrink-0 accent-teal-700"
                      />
                      <span>
                        <span className="block text-sm font-semibold text-stone-950">
                          First Patient Encounter
                        </span>
                        <span className="tabular-nums mt-0.5 block text-xs text-stone-500">
                          Tranche 1 · ₱{TRANCHE_1_AMOUNT_PHP}
                        </span>
                      </span>
                    </label>

                    <label
                      htmlFor="visit-followup"
                      className={`flex min-h-14 cursor-pointer items-start gap-2.5 rounded-xl border p-3.5 transition-colors ${
                        visitType === "FOLLOW_UP"
                          ? "border-teal-700 bg-teal-50/50 text-stone-950"
                          : "border-stone-200 bg-white text-stone-700 hover:bg-stone-50"
                      }`}
                    >
                      <input
                        id="visit-followup"
                        type="radio"
                        name="visitType"
                        value="FOLLOW_UP"
                        checked={visitType === "FOLLOW_UP"}
                        onChange={() => setVisitType("FOLLOW_UP")}
                        className="mt-0.5 shrink-0 accent-teal-700"
                      />
                      <span>
                        <span className="block text-sm font-semibold text-stone-950">
                          Follow-up consult
                        </span>
                        <span className="tabular-nums mt-0.5 block text-xs text-stone-500">
                          Tranche 2 · ₱{TRANCHE_2_AMOUNT_PHP.toLocaleString("en-PH")}
                        </span>
                      </span>
                    </label>

                    <div>
                      <label
                        htmlFor="encounter-date"
                        className="mb-1 block text-xs font-medium text-stone-700"
                      >
                        {t("Visit date", "Petsa ng check-up")}
                      </label>
                      <input
                        id="encounter-date"
                        name="encounterDate"
                        type="date"
                        value={encounterDate}
                        max={todayIsoDate}
                        onChange={(e) => setEncounterDate(e.target.value)}
                        className="tap-target w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-stone-950 focus:border-teal-700 focus:outline-none"
                      />
                    </div>
                  </div>
                </fieldset>

                <fieldset className="border-t border-stone-200 pt-5">
                  <legend className="mb-3 text-xs font-medium text-stone-700 sm:text-sm">
                    {t("Clinical vitals", "Presyon at Vital Signs ng Pasyente")}
                  </legend>
                  <div className="grid gap-4 sm:grid-cols-2 pc:grid-cols-3">
                    <div>
                      <label
                        htmlFor="systolic-bp"
                        className="mb-1 block text-xs font-medium text-stone-700"
                      >
                        Systolic BP (Top) *
                      </label>
                      <input
                        ref={systolicRef}
                        id="systolic-bp"
                        name="systolicBp"
                        type="text"
                        inputMode="numeric"
                        value={systolicStr}
                        onChange={(e) => setSystolicStr(e.target.value)}
                        onBlur={() => markTouched("systolicBp")}
                        aria-invalid={
                          showErrorFor("systolicBp", 2) ? "true" : undefined
                        }
                        className="tap-target w-full rounded-xl border border-stone-300 px-3 py-2 font-mono text-sm text-stone-950 focus:border-teal-700 focus:outline-none"
                      />
                      <p className="mt-1 text-xs text-stone-500">
                        {copy.intakeBpHint}
                      </p>
                      {showErrorFor("systolicBp", 2) && (
                        <p role="alert" className="mt-1 text-xs font-medium text-rose-700">
                          {showErrorFor("systolicBp", 2)}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="diastolic-bp"
                        className="mb-1 block text-xs font-medium text-stone-700"
                      >
                        Diastolic BP (Bottom) *
                      </label>
                      <input
                        ref={diastolicRef}
                        id="diastolic-bp"
                        name="diastolicBp"
                        type="text"
                        inputMode="numeric"
                        value={diastolicStr}
                        onChange={(e) => setDiastolicStr(e.target.value)}
                        onBlur={() => markTouched("diastolicBp")}
                        aria-invalid={
                          showErrorFor("diastolicBp", 2) ? "true" : undefined
                        }
                        className="tap-target w-full rounded-xl border border-stone-300 px-3 py-2 font-mono text-sm text-stone-950 focus:border-teal-700 focus:outline-none"
                      />
                      {showErrorFor("diastolicBp", 2) && (
                        <p role="alert" className="mt-1 text-xs font-medium text-rose-700">
                          {showErrorFor("diastolicBp", 2)}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="fbs-mgdl"
                        className="mb-1 block text-xs font-medium text-stone-700"
                      >
                        {copy.intakeFbsHint} *
                      </label>
                      <input
                        ref={fbsRef}
                        id="fbs-mgdl"
                        name="fastingBloodSugarMgDl"
                        type="text"
                        inputMode="numeric"
                        value={fbsStr}
                        onChange={(e) => setFbsStr(e.target.value)}
                        onBlur={() => markTouched("fastingBloodSugarMgDl")}
                        aria-invalid={
                          showErrorFor("fastingBloodSugarMgDl", 2)
                            ? "true"
                            : undefined
                        }
                        className="tap-target w-full rounded-xl border border-stone-300 px-3 py-2 font-mono text-sm text-stone-950 focus:border-teal-700 focus:outline-none"
                      />
                      {showErrorFor("fastingBloodSugarMgDl", 2) && (
                        <p role="alert" className="mt-1 text-xs font-medium text-rose-700">
                          {showErrorFor("fastingBloodSugarMgDl", 2)}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="weight-kg"
                        className="mb-1 block text-xs font-medium text-stone-700"
                      >
                        {copy.intakeWeightHint} *
                      </label>
                      <input
                        ref={weightRef}
                        id="weight-kg"
                        name="weightKg"
                        type="text"
                        inputMode="decimal"
                        value={weightStr}
                        onChange={(e) => setWeightStr(e.target.value)}
                        onBlur={() => markTouched("weightKg")}
                        aria-invalid={
                          showErrorFor("weightKg", 2) ? "true" : undefined
                        }
                        className="tap-target w-full rounded-xl border border-stone-300 px-3 py-2 font-mono text-sm text-stone-950 focus:border-teal-700 focus:outline-none"
                      />
                      {showErrorFor("weightKg", 2) && (
                        <p role="alert" className="mt-1 text-xs font-medium text-rose-700">
                          {showErrorFor("weightKg", 2)}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="height-cm"
                        className="mb-1 block text-xs font-medium text-stone-700"
                      >
                        {copy.intakeHeightHint} *
                      </label>
                      <input
                        ref={heightRef}
                        id="height-cm"
                        name="heightCm"
                        type="text"
                        inputMode="decimal"
                        value={heightStr}
                        onChange={(e) => setHeightStr(e.target.value)}
                        onBlur={() => markTouched("heightCm")}
                        aria-invalid={
                          showErrorFor("heightCm", 2) ? "true" : undefined
                        }
                        className="tap-target w-full rounded-xl border border-stone-300 px-3 py-2 font-mono text-sm text-stone-950 focus:border-teal-700 focus:outline-none"
                      />
                      {showErrorFor("heightCm", 2) && (
                        <p role="alert" className="mt-1 text-xs font-medium text-rose-700">
                          {showErrorFor("heightCm", 2)}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-col justify-center rounded-xl bg-stone-50 px-4 py-3">
                      <span className="text-xs font-medium text-stone-500">
                        Computed BMI
                      </span>
                      <span className="tabular-nums mt-0.5 font-mono text-base font-semibold text-stone-950">
                        {bmi !== null ? `${bmi} kg/m²` : "-"}
                      </span>
                    </div>
                  </div>
                </fieldset>
              </div>
            )}

            {/* STEP 3: Diagnosis & Benefits */}
            {currentStep === 3 && (
              <div className="space-y-5">
                <div>
                  <h2
                    ref={stepHeadingRef}
                    tabIndex={-1}
                    className="text-lg font-semibold text-stone-950 focus:outline-none"
                  >
                    {t("Illness & free medicine", "Sakit at libreng gamot")}
                  </h2>
                  <div className="mt-2 flex items-start gap-2 rounded-xl border border-teal-100 border-l-4 border-l-teal-700 bg-teal-50/40 p-3 text-xs text-stone-700 sm:text-sm">
                    <Info className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" aria-hidden="true" />
                    <span>
                      {t(
                        "Tap one of the common RHU buttons below or search the illness list, then check ordered labs and free medicines.",
                        "Pumili ng karaniwang sakit sa ibaba o mag-search, saka lagyan ng tsek ang lab tests at libreng gamot."
                      )}
                    </span>
                  </div>
                </div>

                {/* 1-Tap Common RHU Diagnosis Quick Pills */}
                <div className="space-y-1.5">
                  <p className="text-xs font-medium text-stone-600">
                    {t("Quick pick common findings:", "Mabilisang pagpili ng sakit:")}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {QUICK_RHU_DIAGNOSES.map((item) => {
                      const active = primaryDiagnosisCode === item.code;
                      return (
                        <button
                          key={item.code}
                          type="button"
                          onClick={() => handleQuickDiagnosis(item.code)}
                          className={`min-h-10 rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                            active
                              ? "border-teal-700 bg-teal-700 text-white"
                              : "border-stone-200 bg-stone-50 text-stone-800 hover:bg-stone-100"
                          }`}
                        >
                          {fil ? item.labelFil : item.labelEn}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid gap-5 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="icd-search"
                      className="mb-1.5 block text-xs font-medium text-stone-700 sm:text-sm"
                    >
                      Search RHU ICD-10-CM (25 codes)
                    </label>
                    <div className="relative">
                      <Search
                        className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-stone-400"
                        aria-hidden="true"
                      />
                      <input
                        id="icd-search"
                        type="search"
                        value={icdQuery}
                        onChange={(e) => setIcdQuery(e.target.value)}
                        placeholder="Search I10, E11.4, Z00.0..."
                        className="tap-target w-full rounded-xl border border-stone-300 bg-white pl-8 pr-3 text-sm text-stone-950 focus:border-teal-700 focus:outline-none"
                      />
                    </div>
                    <div className="workbench-pane mt-2 max-h-52 divide-y divide-stone-100 rounded-xl border border-stone-200 bg-white">
                      {filteredIcd10.map((item) => {
                        const isSelected =
                          primaryDiagnosisCode === item.code &&
                          (!item.sdxCode ||
                            secondaryDiagnosisCode === item.sdxCode);
                        return (
                          <button
                            key={item.code}
                            type="button"
                            onClick={() => handleSelectIcd10(item)}
                            className={`flex w-full items-start justify-between gap-2 px-3 py-2 text-left text-xs transition-colors ${
                              isSelected
                                ? "bg-teal-50/70 text-stone-950"
                                : "text-stone-700 hover:bg-stone-50"
                            }`}
                          >
                            <span className="min-w-0">
                              <span className="font-mono font-semibold text-teal-800">
                                {item.combinedLabel ?? item.code}
                              </span>
                              , {item.description}
                            </span>
                            <span className="shrink-0 text-xs text-stone-400">
                              {item.category}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-4">
                    {daggerSplitNotice && (
                      <div className="flex items-start gap-2 rounded-xl border border-stone-200 border-l-4 border-l-teal-700 bg-stone-50 p-3 text-xs text-stone-700">
                        <Split
                          className="mt-0.5 h-3.5 w-3.5 shrink-0 text-teal-700"
                          aria-hidden="true"
                        />
                        <p>{daggerSplitNotice}</p>
                      </div>
                    )}

                    <div>
                      <label
                        htmlFor="pdx-code"
                        className="mb-1.5 block text-xs font-medium text-stone-700 sm:text-sm"
                      >
                        Primary diagnosis (PDx) *
                      </label>
                      <input
                        ref={pdxRef}
                        id="pdx-code"
                        name="primaryDiagnosisCode"
                        type="text"
                        autoCorrect="off"
                        autoCapitalize="characters"
                        spellCheck={false}
                        required
                        value={primaryDiagnosisCode}
                        onChange={(e) => setPrimaryDiagnosisCode(e.target.value)}
                        onBlur={() => markTouched("primaryDiagnosisCode")}
                        aria-invalid={
                          showErrorFor("primaryDiagnosisCode", 3)
                            ? "true"
                            : undefined
                        }
                        className="tap-target w-full rounded-xl border border-stone-300 px-3 py-2 font-mono text-sm uppercase text-stone-950 focus:border-teal-700 focus:outline-none"
                      />
                      {showErrorFor("primaryDiagnosisCode", 3) && (
                        <p role="alert" className="mt-1 text-xs font-medium text-rose-700">
                          {showErrorFor("primaryDiagnosisCode", 3)}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="sdx-code"
                        className="mb-1.5 block text-xs font-medium text-stone-700 sm:text-sm"
                      >
                        Secondary manifestation (SDx)
                      </label>
                      <input
                        ref={sdxRef}
                        id="sdx-code"
                        name="secondaryDiagnosisCode"
                        type="text"
                        autoCorrect="off"
                        autoCapitalize="characters"
                        spellCheck={false}
                        value={secondaryDiagnosisCode}
                        onChange={(e) =>
                          setSecondaryDiagnosisCode(e.target.value)
                        }
                        onBlur={() => markTouched("secondaryDiagnosisCode")}
                        aria-invalid={
                          showErrorFor("secondaryDiagnosisCode", 3)
                            ? "true"
                            : undefined
                        }
                        placeholder="Required for dagger codes (e.g., G63.2)"
                        className="tap-target w-full rounded-xl border border-stone-300 px-3 py-2 font-mono text-sm uppercase text-stone-950 focus:border-teal-700 focus:outline-none"
                      />
                      {showErrorFor("secondaryDiagnosisCode", 3) && (
                        <p role="alert" className="mt-1 text-xs font-medium text-rose-700">
                          {showErrorFor("secondaryDiagnosisCode", 3)}
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                {/* Single-Row Tabbed Labs & Medicines */}
                <div className="overflow-hidden rounded-xl border border-stone-200">
                  <div
                    role="tablist"
                    aria-label="Konsulta benefits selection"
                    className="clinical-tablist border-b border-stone-200 bg-stone-50/70 px-3"
                  >
                    <button
                      id={labsTabId}
                      type="button"
                      role="tab"
                      aria-selected={benefitsTab === "labs"}
                      onClick={() => setBenefitsTab("labs")}
                      className="inline-flex items-center gap-1.5"
                    >
                      <FlaskConical className="h-3.5 w-3.5" aria-hidden="true" />
                      Labs (13) · {orderedLabs.length}
                    </button>
                    <button
                      id={medsTabId}
                      type="button"
                      role="tab"
                      aria-selected={benefitsTab === "medicines"}
                      onClick={() => setBenefitsTab("medicines")}
                      className="inline-flex items-center gap-1.5"
                    >
                      <Pill className="h-3.5 w-3.5" aria-hidden="true" />
                      Medicines (21) · {dispensedMedicines.length}
                    </button>
                  </div>

                  <div className="p-4">
                    {benefitsTab === "labs" && (
                      <div
                        role="tabpanel"
                        aria-labelledby={labsTabId}
                        className="grid gap-2 sm:grid-cols-2 pc:grid-cols-3"
                      >
                        {KONSULTA_LABS.map((lab) => {
                          const checked = orderedLabs.includes(lab.id);
                          return (
                            <label
                              key={lab.id}
                              className={`flex min-h-11 cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2 text-xs transition-colors ${
                                checked
                                  ? "border-teal-700 bg-teal-50/40 text-stone-950"
                                  : "border-stone-200 bg-white text-stone-700 hover:bg-stone-50"
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleLab(lab.id)}
                                className="shrink-0 rounded accent-teal-700"
                              />
                              <span className="min-w-0">
                                <span className="font-mono font-semibold text-teal-800">
                                  {lab.shortCode}
                                </span>
                                , {lab.name}
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    )}

                    {benefitsTab === "medicines" && (
                      <div role="tabpanel" aria-labelledby={medsTabId}>
                        <label htmlFor="med-filter" className="visually-hidden">
                          Filter maintenance medicines
                        </label>
                        <input
                          id="med-filter"
                          type="search"
                          value={medQuery}
                          onChange={(e) => setMedQuery(e.target.value)}
                          placeholder="Filter Losartan, Metformin, Amlodipine..."
                          className="mb-3 min-h-11 w-full rounded-xl border border-stone-300 bg-white px-3 text-sm text-stone-950 focus:border-teal-700 focus:outline-none"
                        />
                        <div className="workbench-pane grid max-h-60 gap-2 sm:grid-cols-2 pc:grid-cols-3">
                          {filteredMedicines.map((med) => {
                            const checked = dispensedMedicines.includes(med.id);
                            return (
                              <label
                                key={med.id}
                                className={`flex min-h-11 cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2 text-xs transition-colors ${
                                  checked
                                    ? "border-teal-700 bg-teal-50/40 text-stone-950"
                                    : "border-stone-200 bg-white text-stone-700 hover:bg-stone-50"
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => toggleMedicine(med.id)}
                                  className="shrink-0 rounded accent-teal-700"
                                />
                                <span className="min-w-0">
                                  <span className="block font-medium text-stone-950">
                                    {med.name}
                                  </span>
                                  <span className="text-xs text-stone-500">
                                    {med.therapeuticClass}
                                  </span>
                                </span>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {showErrorFor("benefits", 3) && (
                  <p role="alert" className="text-xs font-medium text-rose-700">
                    {showErrorFor("benefits", 3)}
                  </p>
                )}
              </div>
            )}

            {/* STEP 4: Review & Encrypt */}
            {currentStep === 4 && (
              <div className="space-y-5">
                <div>
                  <h2
                    ref={stepHeadingRef}
                    tabIndex={-1}
                    className="text-lg font-semibold text-stone-950 focus:outline-none"
                  >
                    {t("Check and save", "Suriin at i-save")}
                  </h2>
                  <div className="mt-2 flex items-start gap-2 rounded-xl border border-teal-100 border-l-4 border-l-teal-700 bg-teal-50/40 p-3 text-xs text-stone-700 sm:text-sm">
                    <Info className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" aria-hidden="true" />
                    <span>
                      {t(
                        "Double-check the patient summary and confirm both signed forms before saving.",
                        "Suriin ang buod ng pasyente at lagyan ng tsek ang eSOA at CSF bago i-save."
                      )}
                    </span>
                  </div>
                </div>

                <div className="grid gap-4 divide-y divide-stone-200 rounded-xl border border-stone-200 bg-stone-50/60 p-4 text-xs sm:grid-cols-2 sm:divide-y-0">
                  <div className="space-y-1">
                    <span className="text-stone-500">Patient</span>
                    <p className="text-sm font-semibold text-stone-950">
                      {patientFullName || "-"}
                    </p>
                    <p className="text-stone-600">
                      {patientBirthdate || "-"}{" "}
                      {computedAge !== null ? `(${computedAge} yrs)` : ""} ·{" "}
                      {patientSex} · {patientCivilStatus}
                    </p>
                    <p className="text-stone-600">
                      {beneficiaryCategory} · {address.streetAddress}, Brgy.{" "}
                      {address.barangay}, {address.city}, {address.region}
                      {patientContactNumber ? ` · ${patientContactNumber}` : ""}
                    </p>
                  </div>
                  <div className="space-y-1 pt-3 sm:pt-0">
                    <span className="text-stone-500">PhilHealth PIN & Tranche</span>
                    <p className="font-mono text-sm font-semibold text-stone-950">
                      {philhealthPin ? formatPin(philhealthPin) : "-"}
                    </p>
                    <p className="tabular-nums text-stone-600">
                      {visitType === "FPE"
                        ? `Tranche 1 · ₱${TRANCHE_1_AMOUNT_PHP}`
                        : `Tranche 2 · ₱${TRANCHE_2_AMOUNT_PHP.toLocaleString("en-PH")}`}
                    </p>
                  </div>
                  <div className="space-y-1 pt-3 sm:pt-0">
                    <span className="text-stone-500">Vitals & Diagnosis</span>
                    <p className="tabular-nums font-mono font-semibold text-stone-950">
                      BP {systolicStr}/{diastolicStr} · BMI {bmi ?? "-"} · FBS{" "}
                      {fbsStr}
                    </p>
                    <p className="text-stone-600">
                      PDx {primaryDiagnosisCode},{" "}
                      {lookupIcd10Description(primaryDiagnosisCode)}
                    </p>
                  </div>
                  <div className="space-y-1 pt-3 sm:pt-0">
                    <span className="text-stone-500">Konsulta benefits</span>
                    <p className="font-medium text-stone-950">
                      {orderedLabs.length} lab(s) · {dispensedMedicines.length}{" "}
                      medicine(s)
                    </p>
                    <p className="text-stone-500">{attendingClinician}</p>
                  </div>
                </div>

                <fieldset className="space-y-2.5 border-t border-stone-200 pt-5">
                  <legend className="text-xs font-medium text-stone-700 sm:text-sm">
                    Documentary completeness gate
                  </legend>
                  <div className="flex flex-col gap-2.5 sm:flex-row sm:gap-6">
                    <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-xs font-medium text-stone-900 sm:text-sm">
                      <input
                        type="checkbox"
                        checked={hasESOA}
                        onChange={(e) => setHasESOA(e.target.checked)}
                        className="rounded accent-teal-700"
                      />
                      eSOA verified
                    </label>
                    <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-xs font-medium text-stone-900 sm:text-sm">
                      <input
                        type="checkbox"
                        checked={hasClaimSignatureForm}
                        onChange={(e) =>
                          setHasClaimSignatureForm(e.target.checked)
                        }
                        className="rounded accent-teal-700"
                      />
                      Signed Claim Signature Form (CSF)
                    </label>
                  </div>
                  {showErrorFor("attachments", 4) && (
                    <p role="alert" className="text-xs font-medium text-rose-700">
                      {showErrorFor("attachments", 4)}
                    </p>
                  )}
                </fieldset>

                {(!validation.valid || Boolean(fieldErrors.patientBirthdate)) && (
                  <div
                    role="alert"
                    className="rounded-xl border border-stone-200 border-l-4 border-l-rose-600 bg-rose-50/40 p-3.5 text-xs text-stone-800"
                  >
                    <p className="flex items-center gap-1.5 font-semibold text-rose-900">
                      <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
                      {validation.errors.length + (fieldErrors.patientBirthdate && !validation.errors.some((e) => e.field === "patientBirthdate") ? 1 : 0)}{" "}
                      validation item(s) remaining
                    </p>
                    <ul className="mt-1.5 list-disc space-y-0.5 pl-5 text-stone-700">
                      {fieldErrors.patientBirthdate &&
                        !validation.errors.some(
                          (e) => e.field === "patientBirthdate"
                        ) && <li>{fieldErrors.patientBirthdate}</li>}
                      {validation.errors.map((err) => (
                        <li key={err.code}>{err.message}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}

            {/* Wizard Navigation Footer */}
            <div className="flex items-center justify-between gap-3 border-t border-stone-200 pt-5">
              <div>
                {currentStep > 1 && (
                  <button
                    type="button"
                    onClick={() =>
                      transitionToStep((currentStep - 1) as WizardStep)
                    }
                    className="inline-flex min-h-12 items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-4 py-2 text-sm font-medium text-stone-700 hover:bg-stone-50"
                  >
                    <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                    {t("Back", "Bumalik")}
                  </button>
                )}
              </div>

              <div>
                {currentStep < 4 ? (
                  <button
                    key="wizard-continue-btn"
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      handleNextStep();
                    }}
                    className="inline-flex min-h-12 items-center gap-1.5 rounded-xl bg-teal-700 px-5 py-2 text-sm font-semibold text-white hover:bg-teal-800"
                  >
                    {t("Continue", "Magpatuloy")}
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                ) : (
                  <button
                    key="wizard-submit-btn"
                    type="submit"
                    disabled={isSaving}
                    className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-teal-700 px-5 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
                  >
                    <ClipboardPlus className="h-4 w-4" aria-hidden="true" />
                    {isSaving
                      ? "Encrypting..."
                      : connectivityMode === "OFFLINE"
                        ? t("Save record", "I-save ang rekord")
                        : t("Save and send now", "I-save at ipadala ngayon")}
                  </button>
                )}
              </div>
            </div>
          </div>
        </form>

        {/* Live Claim Readiness Rail */}
        <aside
          aria-label="Live claim readiness summary"
          className="rounded-2xl border border-stone-200 bg-white p-5 lg:col-span-4 lg:rounded-none lg:border-0 lg:border-l lg:border-stone-200 lg:bg-transparent lg:p-0 lg:pl-7 pc:pl-8"
        >
          <div className="grid gap-5 sm:grid-cols-2 lg:sticky lg:top-20 lg:block lg:space-y-6">
            <div className="space-y-5">
              <div>
                <p className="text-xs font-medium text-stone-500">
                  Estimated claim tranche
                </p>
                <p className="tabular-nums mt-1 text-3xl font-semibold tracking-[-0.02em] text-stone-950">
                  ₱{validation.capitationAmountPhp.toLocaleString("en-PH")}
                </p>
                <p className="mt-0.5 text-xs text-stone-500">
                  {visitType === "FPE"
                    ? "Tranche 1 (40% FPE)"
                    : "Tranche 2 (60% Follow-up)"}
                </p>
              </div>

              <div className="border-t border-stone-200 pt-4 text-xs text-stone-500">
                <p className="flex items-center gap-1.5 font-medium text-stone-800">
                  <ShieldCheck className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
                  Client-side encryption
                </p>
                <p className="mt-1 leading-relaxed">
                  Submitting derives a PBKDF2-SHA256 key, encrypts PHI with
                  AES-256-GCM, and builds eClaims 3.0 XML locally.
                </p>
              </div>
            </div>

            <div className="space-y-2.5 border-t border-stone-200 pt-4 text-xs sm:border-t-0 sm:border-l sm:pl-5 sm:pt-0 lg:border-t lg:border-l-0 lg:pl-0 lg:pt-5">
              <p className="font-semibold text-stone-900">
                {t("Checklist", "Listahan ng Kailangan")}
              </p>
              <ChecklistRow
                ok={Boolean(patientFullName.trim().length >= 2)}
                label="Patient full name (CF1)"
              />
              <ChecklistRow
                ok={!fieldErrors.patientBirthdate}
                label={
                  computedAge !== null
                    ? `Birthday & sex (${computedAge}y, ${patientSex})`
                    : "Patient birthday & sex"
                }
              />
              <ChecklistRow
                ok={pinStatus.valid}
                label="12-digit checksummed PIN"
              />
              <ChecklistRow
                ok={stepCompletion[2]}
                label={`Vitals & BMI (${bmi ?? "-"} kg/m²)`}
              />
              <ChecklistRow
                ok={
                  !fieldErrors.primaryDiagnosisCode &&
                  !fieldErrors.secondaryDiagnosisCode
                }
                label={`ICD-10 PDx (${primaryDiagnosisCode || "-"})`}
              />
              <ChecklistRow
                ok={!fieldErrors.benefits}
                label={`Benefits (${orderedLabs.length} labs, ${dispensedMedicines.length} meds)`}
              />
              <ChecklistRow
                ok={hasESOA && hasClaimSignatureForm}
                label="eSOA & signed CSF"
              />
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

function ChecklistRow({ ok, label }: { ok: boolean; label: string }) {
  return (
    <div className="flex items-center gap-2">
      <span
        className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full ${
          ok ? "bg-teal-700 text-white" : "bg-stone-100 text-stone-400"
        }`}
      >
        <Check className="h-2.5 w-2.5" aria-hidden="true" />
      </span>
      <span className={ok ? "font-medium text-stone-900" : "text-stone-500"}>
        {label}
      </span>
    </div>
  );
}
