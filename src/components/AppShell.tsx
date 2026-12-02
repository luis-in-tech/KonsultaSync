"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useLiveQuery } from "dexie-react-hooks";
import {
  Activity,
  ClipboardPlus,
  DatabaseBackup,
  Eye,
  FileSpreadsheet,
  Globe,
  HeartPulse,
  HelpCircle,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Unlock,
  X,
} from "lucide-react";
import { useKonsulta } from "@/context/KonsultaContext";
import {
  ROLE_META,
  canAccessRoute,
  hasPermission,
  isDemoModeEnabled,
} from "@/lib/auth";
import { InstallAppButton } from "./PwaManager";
import { TutorialBubble } from "./TutorialBubble";
import { getDb } from "@/lib/db";
import { UI_COPY } from "@/lib/i18n";
import { RHU_MEYCAUAYAN_CONFIG } from "@/lib/philhealth-validator";
import { useDialogModal } from "@/lib/useDialogModal";

interface NavItem {
  href: string;
  label: string;
  shortLabel: string;
  section: "Workspace" | "Governance" | "Citizen";
  icon: React.ComponentType<React.SVGProps<SVGSVGElement>>;
  badge?: number;
  hasError?: boolean;
  visible: boolean;
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const drawerRef = useRef<HTMLDialogElement | null>(null);
  const justLoggedOutRef = useRef(false);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  const isAuthPage = pathname === "/login" || pathname === "/signup";

  const {
    isReady,
    isAuthLoading,
    user,
    logout,
    language,
    toggleLanguage,
    isDyslexiaMode,
    toggleDyslexiaMode,
    openTutorial,
    connectivityMode,
    toggleConnectivity,
    isVaultUnlocked,
    lockVault,
    openUnlockModal,
    seedDemo,
    isSeeding,
  } = useKonsulta();

  const copy = UI_COPY[language];
  const fil = language === "fil";

  useEffect(() => {
    if (isAuthPage) {
      justLoggedOutRef.current = false;
      return;
    }
    if (!isAuthLoading && !user && !justLoggedOutRef.current) {
      router.replace("/signup");
    }
  }, [isAuthPage, isAuthLoading, user, router]);

  const encounters = useLiveQuery(async () => {
    const db = getDb();
    if (!db) return [];
    return db.encounters.toArray();
  }, [isReady]);

  const counts = useMemo(() => {
    const list = encounters ?? [];
    const queued = list.filter((e) => e.status === "OFFLINE_QUEUED").length;
    const errors = list.filter((e) => e.status === "VALIDATION_ERROR").length;
    return { total: list.length, queued, errors, actionable: queued + errors };
  }, [encounters]);

  const navItems: NavItem[] = useMemo(() => {
    if (!user) return [];
    const role = user.role;
    const all: NavItem[] = [
      {
        href: "/",
        label: copy.navOverview,
        shortLabel: fil ? "Simula" : "Home",
        section: "Workspace",
        icon: LayoutDashboard,
        visible: hasPermission(role, "view_home"),
      },
      {
        href: "/intake",
        label: copy.navIntake,
        shortLabel: fil ? "Pasyente" : "Intake",
        section: "Workspace",
        icon: ClipboardPlus,
        visible: hasPermission(role, "intake_patient"),
      },
      {
        href: "/sync",
        label: copy.navSync,
        shortLabel: fil ? "Ipadala" : "Sync",
        section: "Workspace",
        icon: RefreshCw,
        badge: counts.actionable > 0 ? counts.actionable : undefined,
        hasError: counts.errors > 0,
        visible: hasPermission(role, "rectify_and_sync"),
      },
      {
        href: "/claims",
        label: copy.navClaims,
        shortLabel: fil ? "Rekord" : "Records",
        section: "Workspace",
        icon: FileSpreadsheet,
        badge: counts.total > 0 ? counts.total : undefined,
        visible: hasPermission(role, "view_all_claims"),
      },
      {
        href: "/audit",
        label: copy.navAudit,
        shortLabel: fil ? "Log" : "Audit",
        section: "Governance",
        icon: ShieldCheck,
        visible: hasPermission(role, "view_audit"),
      },
      {
        href: "/portal",
        label: copy.navPortal,
        shortLabel: fil ? "Kalusugan" : "Health",
        section: "Citizen",
        icon: HeartPulse,
        visible: hasPermission(role, "view_patient_portal"),
      },
    ];
    return all.filter((item) => item.visible);
  }, [user, copy, fil, counts]);

  useDialogModal({
    dialogRef: drawerRef,
    isOpen: isDrawerOpen,
    onClose: () => setIsDrawerOpen(false),
  });

  if (isAuthPage) {
    return <>{children}</>;
  }

  if (isAuthLoading || !user) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-[#faf7f2] px-4">
        <p className="text-sm font-medium text-stone-600">
          Loading KonsultaSync workspace...
        </p>
      </div>
    );
  }

  const roleMeta = ROLE_META[user.role];
  const isAuthorized = canAccessRoute(user.role, pathname);
  const canManageVault = hasPermission(user.role, "manage_vault");
  const canSeedDemo =
    isDemoModeEnabled() && hasPermission(user.role, "seed_demo");
  const isCitizen = user.role === "PATIENT";

  const pageTitleMap: Record<string, string> = {
    "/": copy.navOverview,
    "/claims": copy.navClaims,
    "/intake": copy.navIntake,
    "/sync": copy.navSync,
    "/audit": copy.navAudit,
    "/portal": copy.navPortal,
  };
  const pageTitle = pageTitleMap[pathname] ?? "Workspace";

  const workspaceItems = navItems.filter((i) => i.section === "Workspace");
  const governanceItems = navItems.filter((i) => i.section === "Governance");
  const citizenItems = navItems.filter((i) => i.section === "Citizen");

  const renderNavSection = (
    title: string,
    items: NavItem[],
    onNavigate?: () => void
  ) => {
    if (items.length === 0) return null;
    return (
      <div>
        <p className="px-2.5 text-xs font-medium text-stone-500">{title}</p>
        <ul className="mt-1.5 space-y-1">
          {items.map((item) => {
            const Icon = item.icon;
            const isActive = pathname === item.href;
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  onClick={onNavigate}
                  aria-current={isActive ? "page" : undefined}
                  className={`flex min-h-11 items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-sm font-medium transition-colors ${
                    isActive
                      ? "bg-white text-stone-950 shadow-2xs ring-1 ring-stone-950/8"
                      : "text-stone-700 hover:bg-stone-200/60 hover:text-stone-950"
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        isActive ? "text-teal-700" : "text-stone-500"
                      }`}
                      aria-hidden="true"
                    />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {typeof item.badge === "number" && (
                    <span
                      className={`tabular-nums shrink-0 rounded-full px-2 py-0.5 font-mono text-xs font-semibold ${
                        item.hasError
                          ? "bg-rose-100 text-rose-800"
                          : isActive
                            ? "bg-stone-100 text-stone-800"
                            : "text-stone-600"
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    );
  };

  const renderSidebarContent = (onNavigate?: () => void) => (
    <div className="flex h-full flex-col bg-[#f3efe7]">
      {/* Brand Lockup */}
      <div className="flex items-center justify-between gap-2 px-4 pt-5 pb-4">
        <Link
          href={roleMeta.homeRoute}
          onClick={onNavigate}
          className="flex min-w-0 items-center gap-2.5 rounded-lg"
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-teal-700 text-white shadow-2xs">
            <Activity className="h-4 w-4" aria-hidden="true" />
          </span>
          <span className="min-w-0">
            <span className="block truncate text-sm font-semibold tracking-tight text-stone-950">
              KonsultaSync
            </span>
            <span className="block truncate text-xs text-stone-600">
              {RHU_MEYCAUAYAN_CONFIG.facilityName.replace(", Bulacan", "")} ·{" "}
              <span className="font-mono">
                {RHU_MEYCAUAYAN_CONFIG.facilityCode}
              </span>
            </span>
          </span>
        </Link>
        {onNavigate && (
          <button
            type="button"
            autoFocus
            onClick={onNavigate}
            aria-label="Close navigation menu"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-stone-600 hover:bg-stone-200/70 hover:text-stone-950"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Role-Filtered Navigation */}
      <nav
        aria-label="Primary navigation"
        className="workbench-pane flex-1 space-y-5 px-3 py-2"
      >
        {renderNavSection(copy.workspaceLabel, workspaceItems, onNavigate)}
        {renderNavSection(copy.governanceLabel, governanceItems, onNavigate)}
        {renderNavSection(copy.citizenLabel, citizenItems, onNavigate)}
      </nav>

      {/* Signed-in User, Language & Actions Footer */}
      <div className="space-y-2.5 border-t border-stone-200/80 p-3">
        <div className="rounded-xl bg-white px-3 py-2.5 ring-1 ring-stone-200/80">
          <p className="truncate text-xs font-semibold text-stone-950">
            {user.fullName}
          </p>
          <p className="mt-0.5 truncate text-xs text-stone-500">
            {fil ? roleMeta.labelFil : roleMeta.label} · Brgy. {user.barangay}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={toggleLanguage}
            className="flex min-h-10 items-center justify-center gap-1.5 rounded-xl border border-stone-200 bg-white px-2.5 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-50"
          >
            <Globe className="h-3.5 w-3.5 shrink-0 text-teal-700" aria-hidden="true" />
            <span className="truncate">{copy.langToggleLabel}</span>
          </button>

          <button
            type="button"
            aria-pressed={isDyslexiaMode}
            onClick={toggleDyslexiaMode}
            className={`flex min-h-10 items-center justify-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-medium transition-colors ${
              isDyslexiaMode
                ? "border-teal-700 bg-teal-700 text-white"
                : "border-stone-200 bg-white text-stone-700 hover:bg-stone-50"
            }`}
          >
            <Eye className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">
              {fil ? "Easy-Read" : "Dyslexia"}
            </span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            justLoggedOutRef.current = true;
            onNavigate?.();
            logout();
            router.replace("/login");
          }}
          className="flex min-h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-stone-200 bg-white px-2.5 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-50"
        >
          <LogOut className="h-3.5 w-3.5 shrink-0 text-stone-500" aria-hidden="true" />
          <span className="truncate">{copy.signOut}</span>
        </button>

        {canSeedDemo && (
          <button
            type="button"
            onClick={() => {
              void seedDemo();
              onNavigate?.();
            }}
            disabled={isSeeding}
            className="flex min-h-10 w-full items-center justify-center gap-2 rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-50 disabled:opacity-60"
          >
            <DatabaseBackup
              className="h-3.5 w-3.5 shrink-0 text-stone-500"
              aria-hidden="true"
            />
            <span className="truncate">
              {isSeeding ? "Resetting..." : copy.seedDemo}
            </span>
          </button>
        )}

        <InstallAppButton />
      </div>
    </div>
  );

  return (
    <div className="app-shell">
      {/* TIER 2 (Tablet 640px-1023px): Dedicated Vertical Icon Rail */}
      <aside
        aria-label="Tablet navigation rail"
        className="sticky top-0 hidden h-dvh flex-col items-center justify-between border-r border-stone-200/80 bg-[#f3efe7] px-2 py-4 sm:flex lg:hidden"
      >
        <div className="flex w-full flex-col items-center gap-3 overflow-y-auto">
          <Link
            href={roleMeta.homeRoute}
            aria-label="KonsultaSync Home"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-teal-700 text-white shadow-2xs"
          >
            <Activity className="h-5 w-5" aria-hidden="true" />
          </Link>

          <nav
            aria-label="Tablet navigation"
            className="flex w-full flex-col items-center gap-1.5 pt-2"
          >
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={isActive ? "page" : undefined}
                  className={`flex min-h-14 w-16 flex-col items-center justify-center gap-1 rounded-2xl px-1 py-1.5 text-[11px] font-medium leading-tight transition-colors ${
                    isActive
                      ? "bg-white text-teal-800 shadow-2xs ring-1 ring-stone-950/8"
                      : "text-stone-600 hover:bg-stone-200/60 hover:text-stone-950"
                  }`}
                >
                  <span className="relative inline-flex items-center justify-center">
                    <Icon
                      className={`h-5 w-5 ${
                        isActive ? "text-teal-700" : "text-stone-500"
                      }`}
                      aria-hidden="true"
                    />
                    {typeof item.badge === "number" && item.badge > 0 && (
                      <span
                        className={`tabular-nums absolute -top-1.5 -right-2.5 min-w-[1.125rem] rounded-full px-1 text-center font-mono text-[10px] leading-4 font-bold ${
                          item.hasError
                            ? "bg-rose-600 text-white"
                            : "bg-stone-800 text-white"
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </span>
                  <span className="max-w-full truncate">{item.shortLabel}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex flex-col items-center gap-2 pt-3">
          <button
            type="button"
            onClick={toggleLanguage}
            aria-label={`Switch language (${copy.langToggleLabel})`}
            className="inline-flex h-11 w-14 items-center justify-center gap-1 rounded-xl border border-stone-200 bg-white text-xs font-semibold text-stone-700 hover:bg-stone-50"
          >
            <Globe className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
            <span>{fil ? "EN" : "FIL"}</span>
          </button>

          <button
            type="button"
            onClick={() => setIsDrawerOpen(true)}
            aria-expanded={isDrawerOpen}
            aria-label="Open account menu and settings"
            className="inline-flex h-11 w-14 items-center justify-center rounded-xl border border-stone-200 bg-white text-stone-700 hover:bg-stone-50"
          >
            <Menu className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </aside>

      {/* TIER 3 & 4 (Laptop 1024px+ / Desktop PC 1440px+): Persistent Left Sidebar */}
      <aside
        aria-label="Sidebar navigation"
        className="sticky top-0 hidden h-dvh border-r border-stone-200/80 bg-[#f3efe7] lg:block"
      >
        {renderSidebarContent()}
      </aside>

      {/* Mobile & Tablet Account / Menu Native <dialog> Drawer */}
      <dialog
        ref={drawerRef}
        closedby="any"
        aria-label="Navigation drawer"
        className="nav-drawer"
      >
        {renderSidebarContent(() => setIsDrawerOpen(false))}
      </dialog>

      {/* Main Content Column */}
      <div className="flex min-w-0 flex-col bg-[#faf7f2]">
        {/* Single-Row Sticky Top Utility Bar (< 12% viewport height) */}
        <header className="sticky top-0 z-30 border-b border-stone-200/80 bg-white/92 backdrop-blur-md">
          <div className="mx-auto flex h-14 w-full max-w-[1160px] flex-nowrap items-center justify-between gap-2 px-3 sm:px-6 lg:px-7 pc:max-w-[1520px] pc:px-10">
            <div className="flex min-w-0 flex-1 items-center gap-2">
              {/* Mobile-only Hamburger */}
              <button
                type="button"
                onClick={() => setIsDrawerOpen(true)}
                aria-expanded={isDrawerOpen}
                aria-label="Open navigation menu"
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-stone-200 bg-white text-stone-700 hover:bg-stone-50 sm:hidden"
              >
                <Menu className="h-4 w-4" aria-hidden="true" />
              </button>

              <p className="min-w-0 truncate text-sm font-medium text-stone-500 sm:text-base">
                <span className="hidden sm:inline">KonsultaSync / </span>
                <span className="font-semibold text-stone-950">{pageTitle}</span>
              </p>
            </div>

            {/* Utility Controls (zero-wrap, zero-collision across all viewports) */}
            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={openTutorial}
                aria-label={fil ? "Buksan ang gabay" : "Open step-by-step guide"}
                className="inline-flex h-10 min-w-10 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full border border-stone-200 bg-white px-2.5 text-xs font-medium text-stone-700 hover:bg-stone-50 sm:px-3"
              >
                <HelpCircle className="h-4 w-4 shrink-0 text-teal-700" aria-hidden="true" />
                <span className="hidden sm:inline">{fil ? "Gabay" : "Guide"}</span>
              </button>

              <button
                type="button"
                aria-pressed={isDyslexiaMode}
                onClick={toggleDyslexiaMode}
                aria-label={
                  fil
                    ? "Palakihin at paluwagin ang mga letra para mas madaling basahin"
                    : "Toggle Easy-Read Dyslexia Mode"
                }
                className={`hidden h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3 text-xs font-medium transition-colors sm:inline-flex ${
                  isDyslexiaMode
                    ? "border-teal-700 bg-teal-700 text-white"
                    : "border-stone-200 bg-white text-stone-700 hover:bg-stone-50"
                }`}
              >
                <span className="font-semibold">Aa</span>
                <span className="hidden lg:inline">
                  {fil ? "Easy-Read" : "Dyslexia Mode"}
                </span>
              </button>

              <button
                type="button"
                onClick={toggleLanguage}
                aria-label={`Switch language (${copy.langToggleLabel})`}
                className="hidden h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-stone-200 bg-white px-3 text-xs font-medium text-stone-700 hover:bg-stone-50 sm:inline-flex lg:hidden"
              >
                <Globe className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
                <span>{fil ? "EN" : "FIL"}</span>
              </button>

              {!isCitizen && (
                <button
                  type="button"
                  onClick={toggleConnectivity}
                  aria-pressed={connectivityMode === "ONLINE"}
                  className="inline-flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-stone-200 bg-white px-2.5 text-xs font-medium text-stone-700 transition-colors hover:bg-stone-50 sm:px-3"
                >
                  <span
                    aria-hidden="true"
                    className={`h-2 w-2 shrink-0 rounded-full ${
                      connectivityMode === "ONLINE"
                        ? "bg-emerald-500"
                        : "bg-amber-500"
                    }`}
                  />
                  <span className="sm:hidden">
                    {connectivityMode === "ONLINE" ? "Online" : "Offline"}
                  </span>
                  <span className="hidden sm:inline">
                    {connectivityMode === "ONLINE"
                      ? copy.onlineLabel
                      : copy.offlineLabel}
                  </span>
                  <span className="tabular-nums font-mono text-xs text-stone-500">
                    · {counts.actionable}
                  </span>
                </button>
              )}

              {canManageVault && (
                <button
                  type="button"
                  onClick={isVaultUnlocked ? lockVault : openUnlockModal}
                  aria-pressed={isVaultUnlocked}
                  aria-label={
                    isVaultUnlocked
                      ? copy.vaultUnlockedLabel
                      : copy.vaultLockedLabel
                  }
                  className={`inline-flex h-10 min-w-10 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 text-xs font-medium transition-colors sm:px-3 ${
                    isVaultUnlocked
                      ? "border-stone-200 bg-white text-stone-700 hover:bg-stone-50"
                      : "border-rose-200 bg-rose-50 text-rose-800 hover:bg-rose-100/70"
                  }`}
                >
                  {isVaultUnlocked ? (
                    <Unlock
                      className="h-3.5 w-3.5 shrink-0 text-teal-700"
                      aria-hidden="true"
                    />
                  ) : (
                    <Lock
                      className="h-3.5 w-3.5 shrink-0 text-rose-600"
                      aria-hidden="true"
                    />
                  )}
                  <span className="hidden sm:inline">
                    {isVaultUnlocked
                      ? copy.vaultUnlockedLabel
                      : copy.vaultLockedLabel}
                  </span>
                </button>
              )}
            </div>
          </div>
        </header>

        <main className="min-w-0 flex-1 px-3.5 pt-4 pb-24 sm:px-6 sm:pt-6 sm:pb-8 lg:px-7 lg:pt-7 lg:pb-10 pc:px-10 pc:pt-8 pc:pb-12">
          <div className="mx-auto w-full max-w-[1160px] pc:max-w-[1520px]">
            {!isAuthorized ? (
              <section className="mx-auto max-w-lg rounded-2xl border border-stone-200 bg-white p-6 text-center sm:p-8">
                <ShieldAlert
                  className="mx-auto h-8 w-8 text-rose-600"
                  aria-hidden="true"
                />
                <h1 className="mt-3 text-lg font-semibold text-stone-950">
                  {copy.restrictedTitle}
                </h1>
                <p className="mt-1.5 text-sm text-stone-600">
                  {copy.restrictedBody}
                </p>
                <p className="mt-2 text-xs text-stone-500">
                  Signed in as {user.fullName} (
                  {fil ? roleMeta.labelFil : roleMeta.label})
                </p>
                <Link
                  href={roleMeta.homeRoute}
                  className="mt-5 inline-flex min-h-11 items-center justify-center rounded-xl bg-teal-700 px-5 py-2 text-sm font-semibold text-white hover:bg-teal-800"
                >
                  {copy.goHome}
                </Link>
              </section>
            ) : (
              children
            )}
          </div>
        </main>

        <TutorialBubble route={pathname} />

        {/* TIER 1 (Phone < 640px): Fixed Safe-Area Bottom Tab Bar */}
        {navItems.length > 0 && (
          <nav
            aria-label="Mobile navigation"
            className="mobile-bottom-nav fixed inset-x-0 bottom-0 z-30 border-t border-stone-200 bg-white/95 backdrop-blur-md sm:hidden"
          >
            <ul
              className="mx-auto grid max-w-lg gap-1"
              style={{
                gridTemplateColumns: `repeat(${Math.min(4, navItems.length)}, minmax(0, 1fr))`,
              }}
            >
              {navItems.slice(0, 4).map((item) => {
                const Icon = item.icon;
                const isActive = pathname === item.href;
                return (
                  <li key={item.href} className="min-w-0">
                    <Link
                      href={item.href}
                      aria-current={isActive ? "page" : undefined}
                      className={`flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1 text-[11px] font-medium leading-tight transition-colors ${
                        isActive
                          ? "bg-teal-50/80 text-teal-800"
                          : "text-stone-600 hover:bg-stone-100 hover:text-stone-900"
                      }`}
                    >
                      <span className="relative inline-flex items-center justify-center">
                        <Icon className="h-5 w-5" aria-hidden="true" />
                        {typeof item.badge === "number" && item.badge > 0 && (
                          <span
                            className={`tabular-nums absolute -top-1.5 -right-2.5 min-w-[1.125rem] rounded-full px-1 text-center font-mono text-[10px] leading-4 font-bold ${
                              item.hasError
                                ? "bg-rose-600 text-white"
                                : "bg-stone-800 text-white"
                            }`}
                          >
                            {item.badge}
                          </span>
                        )}
                      </span>
                      <span className="max-w-full truncate">
                        {item.shortLabel}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
        )}
      </div>
    </div>
  );
}
