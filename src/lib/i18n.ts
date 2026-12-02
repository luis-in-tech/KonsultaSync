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
    navOverview: "Pangunahing Pahina",
    navClaims: "Lahat ng Rekord",
    navIntake: "Bagong Pasyente",
    navSync: "Ayusin at Ipadala",
    navAudit: "Tala ng Seguridad",
    navPortal: "Aking Kalusugan",
    workspaceLabel: "Mga Gawain",
    governanceLabel: "Pamamahala",
    citizenLabel: "Serbisyo para sa Mamamayan",
    onlineLabel: "Online",
    offlineLabel: "Offline",
    vaultUnlockedLabel: "Bukas ang Vault",
    vaultLockedLabel: "Naka-lock",
    signOut: "Mag-sign out",
    seedDemo: "I-reset ang Demo",
    langToggleLabel: "English",
    restrictedTitle: "Para lamang po sa awtorisadong kawani ng RHU",
    restrictedBody:
      "Walang pahintulot ang kasalukuyang account na buksan ang pahinang ito.",
    goHome: "Bumalik sa pangunahing pahina",
    portalGreeting: "Magandang araw po",
    portalSubtitle:
      "Tingnan po rito ang inyong libreng PhilHealth Konsulta check-up, mga laboratoryo, at libreng gamot.",
    portalCheckupDoneTitle: "Naitala na ang inyong taunang Konsulta check-up",
    portalCheckupDoneDesc:
      "Naisumite na ng Barangay Health Station ang inyong First Patient Encounter para sa ₱1,700 Konsulta benefit ngayong taon.",
    portalCheckupPendingTitle:
      "Magpa-check-up nang libre sa Barangay Health Station",
    portalCheckupPendingDesc:
      "Magdala lamang po ng kahit anong Valid ID o PhilHealth number sa inyong Barangay Health Station para sa libreng konsultasyon.",
    portalVisitsTitle: "Inyong mga check-up, laboratoryo, at libreng gamot",
    portalNoVisits:
      "Wala pang naitalang pagbisita sa ilalim ng inyong PhilHealth PIN. Maaari pong magtanong sa Barangay Health Worker pagkatapos ng check-up.",
    portalRemindersTitle: "Mga paalala bago pumunta sa health center",
    intakeNameHelp:
      "Buong pangalan ng pasyente (Unang Pangalan, Gitnang Pangalan, Apelyido).",
    intakePinHelp: "12-digit na PhilHealth ID number ng pasyente.",
    intakeBpHint: "Presyon ng Dugo (halimbawa: 120 / 80)",
    intakeWeightHint: "Timbang sa kilo (kg)",
    intakeHeightHint: "Taas sa sentimetro (cm)",
    intakeFbsHint: "Asukal sa Dugo (Fasting Blood Sugar)",
  },
};
