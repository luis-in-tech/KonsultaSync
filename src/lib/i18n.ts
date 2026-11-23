export type UiLanguage = "en" | "fil";

export interface UiCopy {
  navOverview: string;
  navClaims: string;
  navIntake: string;
  navSync: string;
  navAudit: string;
  navPortal: string;
  workspaceLabel: string;
  governanceLabel: string;
  citizenLabel: string;
  onlineLabel: string;
  offlineLabel: string;
  vaultUnlockedLabel: string;
  vaultLockedLabel: string;
  signOut: string;
  seedDemo: string;
  langToggleLabel: string;
  restrictedTitle: string;
  restrictedBody: string;
  goHome: string;
  portalGreeting: string;
  portalSubtitle: string;
  portalCheckupDoneTitle: string;
  portalCheckupDoneDesc: string;
  portalCheckupPendingTitle: string;
  portalCheckupPendingDesc: string;
  portalVisitsTitle: string;
  portalNoVisits: string;
  portalRemindersTitle: string;
  intakeNameHelp: string;
  intakePinHelp: string;
  intakeBpHint: string;
  intakeWeightHint: string;
  intakeHeightHint: string;
  intakeFbsHint: string;
}

export const UI_COPY: Record<UiLanguage, UiCopy> = {
  en: {
    navOverview: "Home",
    navClaims: "All Records",
    navIntake: "New Patient",
    navSync: "Fix & Send",
    navAudit: "Safety Log",
    navPortal: "My Health",
    workspaceLabel: "Workspace",
    governanceLabel: "Governance",
    citizenLabel: "Citizen Portal",
    onlineLabel: "Online",
    offlineLabel: "Offline",
    vaultUnlockedLabel: "Vault unlocked",
    vaultLockedLabel: "Vault locked",
    signOut: "Sign out",
    seedDemo: "Seed demo data",
    langToggleLabel: "Tagalog",
    restrictedTitle: "Restricted to authorized RHU staff",
    restrictedBody:
      "Your current account role does not have permission to open this workspace page.",
    goHome: "Return to my workspace",
    portalGreeting: "Magandang araw",
    portalSubtitle:
      "Your free PhilHealth Konsulta check-up, laboratory tests, and maintenance medicines record.",
    portalCheckupDoneTitle: "Your annual Konsulta check-up is recorded",
    portalCheckupDoneDesc:
      "Your Barangay Health Station has logged your First Patient Encounter for this year's ₱1,700 Konsulta benefit.",
    portalCheckupPendingTitle: "Ready for your free annual Konsulta check-up",
    portalCheckupPendingDesc:
      "Visit your Barangay Health Station with any valid ID or your PhilHealth number to claim your free check-up.",
    portalVisitsTitle: "Your health station visits & free medicines",
    portalNoVisits:
      "No clinic visits matched your PhilHealth PIN yet. Ask your Barangay Health Worker after your check-up.",
    portalRemindersTitle: "Simple reminders for your next clinic visit",
    intakeNameHelp: "Write the patient's full name (Pangalan at Apelyido).",
    intakePinHelp: "12-digit PhilHealth ID number (Numero sa PhilHealth).",
    intakeBpHint: "Presyon ng Dugo (e.g., 120 / 80)",
    intakeWeightHint: "Timbang (kg)",
    intakeHeightHint: "Taas (cm)",
    intakeFbsHint: "Asukal sa Dugo / Fasting Blood Sugar",
  },
  fil: {
    navOverview: "Tahanan",
    navClaims: "Lahat ng Rekord",
    navIntake: "Bagong Pasyente",
    navSync: "Ayusin at Ipadala",
    navAudit: "Tala ng Seguridad",
    navPortal: "Aking Kalusugan",
    workspaceLabel: "Trabaho",
    governanceLabel: "Pamamahala",
    citizenLabel: "Serbisyo ng Mamamayan",
    onlineLabel: "May Internet",
    offlineLabel: "Walang Internet",
    vaultUnlockedLabel: "Bukas ang Vault",
    vaultLockedLabel: "Nakakandado",
    signOut: "Mag-log out",
    seedDemo: "I-reset ang Demo",
    langToggleLabel: "English",
    restrictedTitle: "Para lamang ito sa awtorisadong kawani ng RHU",
    restrictedBody:
      "Walang pahintulot ang kasalukuyang account na buksan ang pahinang ito.",
    goHome: "Bumalik sa aking pahina",
    portalGreeting: "Magandang araw",
    portalSubtitle:
      "Tingnan dito ang iyong libreng PhilHealth Konsulta check-up, mga laboratoryo, at libreng gamot.",
    portalCheckupDoneTitle: "Nakatala na ang iyong taunang Konsulta check-up",
    portalCheckupDoneDesc:
      "Naisumite na ng Barangay Health Station ang iyong First Patient Encounter para sa ₱1,700 Konsulta benefit.",
    portalCheckupPendingTitle: "Magpa-check-up nang libre sa Barangay Health Station",
    portalCheckupPendingDesc:
      "Magdala ng valid ID o PhilHealth number sa inyong Barangay Health Station para sa libreng konsultasyon.",
    portalVisitsTitle: "Iyong mga pagbisita, lab test, at libreng gamot",
    portalNoVisits:
      "Wala pang naitalang pagbisita sa ilalim ng iyong PhilHealth PIN. Magtanong sa Barangay Health Worker.",
    portalRemindersTitle: "Mga paalala sa pagpunta sa health center",
    intakeNameHelp: "Buong pangalan ng pasyente (Unang Pangalan, Gitna, Apelyido).",
    intakePinHelp: "12-digit na numero ng PhilHealth ID.",
    intakeBpHint: "Presyon ng Dugo (halimbawa: 120 / 80)",
    intakeWeightHint: "Timbang sa kilo (kg)",
    intakeHeightHint: "Taas sa sentimetro (cm)",
    intakeFbsHint: "Asukal sa Dugo (Fasting Blood Sugar)",
  },
};
