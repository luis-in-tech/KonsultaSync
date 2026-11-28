import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "KonsultaSync — Offline-First PhilHealth Konsulta & eClaims 3.0",
    short_name: "KonsultaSync",
    description:
      "RA 10173 zero-knowledge offline-first PhilHealth Konsulta / YAKAP capitation claim engine for Philippine RHUs, BHS, and Citizens.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#faf7f2",
    theme_color: "#0f766e",
    orientation: "any",
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
      },
      {
        src: "/icons/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
      },
    ],
  };
}
