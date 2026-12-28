import { requireAdmin } from "@/lib/admin-auth";
import Link from "next/link";
import { AdminGoennerMembersClient, type StatusFilter } from "@/components/admin-goenner-members-client";
import type { CategoryFilter } from "@/components/admin/admin-ui";
import { AdminPageHeader } from "@/components/admin/ui/admin-page-header";
import { GOENNER_FINANCE_START_YEAR, type GoennerMemberRow, type GoennerPaymentRow } from "@/lib/goenner-finance";
import { loadAmountChanges } from "@/lib/goenner-amounts";
import { createSupabaseUserServerClient } from "@/lib/supabase/user-server";

export const dynamic = "force-dynamic";

type SearchParams = Promise<{ year?: string; status?: string; bereich?: string }>;

/** Gönner, Sponsoren und Partner: Kategorie, Stufe, Jahresbeitrag, bezahlt/offen. Die bisherige Mitgliederliste, jetzt in Finanzen. */
export default async function AdminFinanzenKontaktePage({ searchParams }: { searchParams: SearchParams }) {
  await requireAdmin();
  const sp = await searchParams;
  const current = new Date().getFullYear();
  const y = Number(sp.year);
  const year = Number.isInteger(y) && y >= GOENNER_FINANCE_START_YEAR && y <= current ? y : current;
  const status: StatusFilter | undefined = sp.status === "open" || sp.status === "paid" ? sp.status : undefined;
  const bereich: CategoryFilter | undefined = sp.bereich === "goenner" || sp.bereich === "sponsor" || sp.bereich === "partner" ? sp.bereich : undefined;

  const supabase = await createSupabaseUserServerClient();
  const [membersRes, paymentsRes, changes] = await Promise.all([
    supabase.from("goenner_members").select("*").order("name", { ascending: true }),
    supabase.from("goenner_payments").select("*"),
    loadAmountChanges(supabase),
  ]);
  const years: number[] = [];
  for (let i = current; i >= GOENNER_FINANCE_START_YEAR; i--) years.push(i);

  return (
    <div className="ap-page fin-page">
      <AdminPageHeader
        eyebrow="Finanzen"
        title="Gönner und Sponsoren"
        description="Jeder Kontakt mit Kategorie, Stufe, Jahresbeitrag und Zahlungsstand. Hier erfasst du neue Kontakte und Zahlungen."
        actions={
          <div className="ap-segment" role="group" aria-label="Jahr wählen">
            {years.map((v) => (
              <Link key={v} href={v === current ? "/admin/finanzen/kontakte" : `/admin/finanzen/kontakte?year=${v}`} className="ap-segment-btn" aria-pressed={v === year}>
                {v}
              </Link>
            ))}
          </div>
        }
      />
      {membersRes.error ? <div className="ap-banner">Kontakte konnten nicht geladen werden: {membersRes.error.message}</div> : null}
      <AdminGoennerMembersClient
        key={`${year}-${status ?? "all"}-${bereich ?? "all"}`}
        members={(membersRes.data as GoennerMemberRow[]) ?? []}
        payments={(paymentsRes.data as GoennerPaymentRow[]) ?? []}
        changes={changes}
        year={year}
        initialStatus={status}
        initialCategory={bereich}
      />
    </div>
  );
}
