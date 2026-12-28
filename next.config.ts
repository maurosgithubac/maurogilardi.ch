import type { NextConfig } from "next";

// Nur Bilder aus dem eigenen Speicher optimieren, nicht aus fremden Supabase-Projekten.
const supabaseHost = process.env.NEXT_PUBLIC_SUPABASE_URL
  ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).hostname
  : "**.supabase.co";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Chromium für die PDF-Rechnung läuft als externes Paket (nicht bündeln).
  serverExternalPackages: ["@sparticuz/chromium", "puppeteer-core"],
  // Chromium-Binärdateien (.br) müssen mit in die Serverfunktion kopiert werden, sonst fehlen sie auf Vercel.
  outputFileTracingIncludes: {
    "/api/admin/**": ["./node_modules/@sparticuz/chromium/bin/**"],
  },
  experimental: {
    optimizePackageImports: ["motion"],
  },
  async redirects() {
    return [{ source: "/goenner", destination: "/sponsoring", permanent: true }];
  },
  async headers() {
    return [
      {
        // Local brand assets change only on deploy — long browser/CDN cache.
        source: "/brand-assets/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
      {
        // Admin-Portal: nie zwischenspeichern (Kundendaten), nicht einbettbar
        source: "/admin/:path*",
        headers: [
          { key: "Cache-Control", value: "private, no-store, max-age=0" },
          { key: "X-Frame-Options", value: "DENY" },
        ],
      },
      {
        source: "/api/admin/:path*",
        headers: [
          { key: "Cache-Control", value: "private, no-store, max-age=0" },
          { key: "X-Frame-Options", value: "DENY" },
        ],
      },
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          { key: "Strict-Transport-Security", value: "max-age=63072000" },
        ],
      },
    ];
  },
  images: {
    formats: ["image/avif", "image/webp"],
    // Bis 3840: grosse Bilder bleiben auf Retina- und 4K-Bildschirmen scharf
    deviceSizes: [640, 750, 1080, 1280, 1920, 2560, 3840],
    imageSizes: [64, 128, 256, 384, 640],
    qualities: [75, 85],
    minimumCacheTTL: 2678400, // 31 days — most assets change only on deploy
    remotePatterns: [
      {
        protocol: "https",
        hostname: supabaseHost,
        pathname: "/storage/v1/object/public/**",
      },
    ],
  },
};

export default nextConfig;
