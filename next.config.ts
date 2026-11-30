import type { NextConfig } from "next";

const isProd = process.env.NODE_ENV === "production";

const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "Cross-Origin-Resource-Policy", value: "same-origin" },
  { key: "X-DNS-Prefetch-Control", value: "off" },
  // HTTPS obligatoire pendant 2 ans (production uniquement : casserait http://localhost).
  ...(isProd ? [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" }] : []),
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // pdfkit lit ses métriques de police sur disque : il ne doit pas être empaqueté.
  serverExternalPackages: ["pdfkit"],
  experimental: {
    // Limite la taille des envois de formulaires (protection contre les requêtes géantes).
    // 6 Mo : imports Excel/CSV (5 Mo maximum par fichier) ; les autres formulaires sont bien plus petits.
    serverActions: { bodySizeLimit: "6mb" },
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      { source: "/api/:path*", headers: [{ key: "Cache-Control", value: "no-store" }] },
      // Images des e-mails (logo de la lettre, 30/11/2026) : affichables par les webmails (Outlook, OVH…), qui les chargent
      // depuis leur propre adresse ; « same-origin » les bloquerait.
      { source: "/email/:path*", headers: [{ key: "Cross-Origin-Resource-Policy", value: "cross-origin" }] },
    ];
  },
};

export default nextConfig;
