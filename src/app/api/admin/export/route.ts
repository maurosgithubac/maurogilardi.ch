import { NextResponse } from "next/server";
import { isAdminSession } from "@/lib/admin-auth";
import { exportFileBase, pickCategories } from "@/lib/finance-export";
import { buildExportXlsx } from "@/lib/finance-export-files";
import { buildExportPdf } from "@/lib/finance-export-pdf";
import { loadExportData } from "@/lib/finance-export-load";

export const maxDuration = 60;

/**
 * Jahresexport Finanzen als PDF oder Excel.
 * GET /api/admin/export?year=2025&format=pdf|xlsx&keys=golf.ausgaben.flug,golf.einnahmen.goenner
 * Ohne keys: alle Kategorien mit Einträgen. Löst nichts aus, reiner Download.
 */
export async function GET(request: Request) {
  if (!(await isAdminSession())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const params = new URL(request.url).searchParams;
  const year = Number(params.get("year"));
  const current = new Date().getFullYear();
  if (!Number.isInteger(year) || year < 2020 || year > current + 1) {
    return NextResponse.json({ error: "Ungültiges Jahr." }, { status: 400 });
  }
  const format = params.get("format") === "xlsx" ? "xlsx" : "pdf";
  const rawKeys = params.get("keys");
  const keys = rawKeys ? rawKeys.split(",").map((k) => k.trim()).filter((k) => /^(golf|privat)\.(einnahmen|ausgaben)\.[a-z_]+$/.test(k)) : null;

  const data = await loadExportData(year);
  if (data.error) {
    return NextResponse.json({ error: `Daten konnten nicht geladen werden: ${data.error}` }, { status: 500 });
  }
  const categories = pickCategories(data, keys);
  if (categories.length === 0) {
    return NextResponse.json({ error: "Keine Kategorie gewählt oder keine Einträge in diesem Jahr." }, { status: 400 });
  }
  const all = !keys || data.categories.filter((c) => c.rows.length > 0).every((c) => keys.includes(c.key));
  const base = exportFileBase(year, categories, all);

  try {
    const buffer = format === "xlsx" ? await buildExportXlsx(year, categories, data) : await buildExportPdf(year, categories);
    const filename = `${base}.${format}`;
    return new NextResponse(new Uint8Array(buffer), {
      headers: {
        "Content-Type": format === "xlsx" ? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" : "application/pdf",
        "Content-Disposition": `attachment; filename="${filename.replace(/[^\x20-\x7E]/g, "_")}"; filename*=UTF-8''${encodeURIComponent(filename)}`,
        "Cache-Control": "no-store",
      },
    });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Unbekannter Fehler";
    return NextResponse.json({ error: `Export fehlgeschlagen: ${message}` }, { status: 500 });
  }
}
