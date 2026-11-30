import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono, Lexend } from "next/font/google";
import "./globals.css";
import { KonsultaProvider } from "@/context/KonsultaContext";
import { AppShell } from "@/components/AppShell";
import { PwaManager } from "@/components/PwaManager";
import { VaultUnlockDialog } from "@/components/VaultUnlockDialog";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const lexend = Lexend({
  subsets: ["latin"],
  variable: "--font-lexend",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#0f766e",
};

export const metadata: Metadata = {
  title: "KonsultaSync — Offline-First PhilHealth Konsulta & eClaims 3.0 Engine",
  description:
    "RA 10173 zero-knowledge offline-first PhilHealth Konsulta / YAKAP capitation claim engine for Philippine Rural Health Units, Barangay Health Stations, and Citizens.",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "KonsultaSync",
  },
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${lexend.variable} ${jetbrainsMono.variable}`}
    >
      <body className="min-h-dvh bg-[#faf7f2] text-stone-950 antialiased">
        <KonsultaProvider>
          <PwaManager />
          <VaultUnlockDialog />
          <AppShell>{children}</AppShell>
        </KonsultaProvider>
      </body>
    </html>
  );
}
