import { requireAdmin } from "@/lib/admin-auth";
import Link from "next/link";
import { FinanceExportClient, type ExportCategorySummary } from "@/components/admin/finance/finance-export-client";
import { AdminPageHeader } from "@/components/admin/ui/admin-page-header";
import { chf } from "@/lib/finance-export";
import { exportYears, loadExportData } from "@/lib/finance-export-load";

export const dynamic = "force-dynamic";

type SearchParams = Promise<{ year?: string }>;

/** Jahresexport: Golf und Privat, Einnahmen und Ausgaben, je Kategorie als PDF oder Excel. */
export default async function AdminFinanzenExportPage({ searchParams }: { searchParams: SearchParams }) {
  await requireAdmin();
  const sp = await searchParams;
  const years = exportYears();
  const y = Number(sp.year);
  // Standard: Vorjahr (Abschluss), im Dezember schon das laufende Jahr
  const now = new Date();
  const fallback = now.getMonth() === 11 ? now.getFullYear() : now.getFullYear() - 1;
  const year = years.includes(y) ? y : fallback;

  const data = await loadExportData(year);
  const categories: ExportCategorySummary[] = data.categories.map((c) => ({
    key: c.key,
    scope: c.scope,
    kind: c.kind,
    label: c.label,
    color: c.color,
    count: c.rows.length,
    total: c.total,
  }));

  return (
    <div className="ap-page fin-page">
      <AdminPageHeader
        eyebrow="Finanzen"
        title="Jahresexport"
        description="Wähle, was in den Export soll: Golf oder Privat, Einnahmen oder Ausgaben, einzelne Kategorien. Du bekommst ein PDF im Brand-Design oder eine Excel-Datei mit Kategorien, Turnieren und offenen Punkten für die Steuern."
        actions={
          <div className="ap-segment" role="group" aria-label="Jahr wählen">
            {years.map((v) => (
              <Link key={v} href={`/admin/finanzen/export?year=${v}`} className="ap-segment-btn" aria-pressed={v === year}>
                {v}
              </Link>
            ))}
          </div>
        }
      />
      {data.error ? <div className="ap-banner ap-banner--warn">Nicht alle Daten konnten geladen werden: {data.error}</div> : null}
      {data.skippedBudget.length > 0 ? (
        <div className="ap-banner ap-banner--warn">
          Die Ausgaben {year} kommen von der Seite Ausgaben. Nur im Budget und darum nicht im Export:{" "}
          {data.skippedBudget.map((b) => `${b.label} (CHF ${chf(b.amount)})`).join(", ")}
        </div>
      ) : null}
      <FinanceExportClient key={year} year={year} categories={categories} />
    </div>
  );
}
