import * as flags from "country-flag-icons/string/3x2";

/**
 * Flaggen als Data-URL (SVG, 3:2), nur für die gebrauchten Länder.
 * Läuft auf dem Server, damit nicht alle 265 Flaggen im Browser-Bundle landen.
 */
export function flagDataUrls(codes: Iterable<string | null>): Record<string, string> {
  const all = flags as unknown as Record<string, string | undefined>;
  const out: Record<string, string> = {};
  for (const code of codes) {
    if (!code || out[code]) continue;
    const svg = all[code];
    if (svg) out[code] = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  }
  return out;
}
