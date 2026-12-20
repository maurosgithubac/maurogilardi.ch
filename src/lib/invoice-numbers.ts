/**
 * Rechnungsnummern (Migration 035): ein Zähler für alle Rechnungen, Format RE-2026-0001.
 * Die laufende Nummer zählt immer weiter, auch über den Jahreswechsel.
 * Fehlt die Migration noch, wird die nächste Nummer aus den gespeicherten Rechnungen berechnet.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { goennerMembershipTiers } from "@/content/goennerMemberships";
import { todayIso } from "@/lib/invoices";

const NUMBER_RE = /^RE-\d{4}-(\d+)$/;

function format(year: number, seq: number): string {
  return `RE-${year}-${String(seq).padStart(4, "0")}`;
}

function zurichYear(): number {
  return Number(new Intl.DateTimeFormat("en", { timeZone: "Europe/Zurich", year: "numeric" }).format(new Date()));
}

async function fallbackNext(supabase: SupabaseClient): Promise<string> {
  const { data } = await supabase.from("invoices").select("number").like("number", "RE-%");
  const last = (data ?? []).reduce((max, r) => {
    const m = NUMBER_RE.exec(String(r.number));
    return m ? Math.max(max, Number(m[1])) : max;
  }, 0);
  return format(zurichYear(), last + 1);
}

/** Zieht die nächste Nummer und verbraucht sie. */
export async function allocateInvoiceNumber(supabase: SupabaseClient): Promise<string> {
  const { data, error } = await supabase.rpc("next_invoice_number");
  if (!error && typeof data === "string") return data;
  return fallbackNext(supabase);
}

/** Zeigt die nächste Nummer, ohne sie zu verbrauchen. */
export async function peekInvoiceNumber(supabase: SupabaseClient): Promise<string> {
  const { data, error } = await supabase.rpc("peek_invoice_number");
  if (!error && typeof data === "string") return data;
  return fallbackNext(supabase);
}

export type GoennerInvoiceTarget = {
  memberId: string | null;
  inquiryId: string | null;
  season: number;
  recipientName: string;
  recipientEmail: string;
  membershipId: string;
  amountChf: number;
};

type ExistingInvoice = { id: string; number: string; member_id: string | null; status: string };

async function findGoennerInvoice(supabase: SupabaseClient, t: GoennerInvoiceTarget): Promise<ExistingInvoice | null | "missing"> {
  const ors = [t.memberId ? `member_id.eq.${t.memberId}` : null, t.inquiryId ? `inquiry_id.eq.${t.inquiryId}` : null].filter(Boolean);
  if (ors.length === 0) return null;
  const { data, error } = await supabase
    .from("invoices")
    .select("id,number,member_id,status")
    .eq("season", t.season)
    .neq("status", "storniert")
    .or(ors.join(","))
    .order("created_at", { ascending: true })
    .limit(1);
  if (error) return "missing";
  return (data?.[0] as ExistingInvoice | undefined) ?? null;
}

/**
 * Nummer der Gönner-Jahresrechnung eines Kontakts für eine Saison.
 * Gibt es schon eine (nicht stornierte) Rechnung, kommt deren Nummer zurück; sonst wird eine neue
 * Nummer gezogen und die Rechnung im Verlauf gespeichert (Status Entwurf).
 * peek = true: nur anzeigen (z. B. Mail-Vorschau), nichts speichern und keine Nummer verbrauchen.
 */
export async function ensureGoennerInvoiceNumber(
  supabase: SupabaseClient,
  t: GoennerInvoiceTarget,
  opts: { peek?: boolean; legacyNumber?: string | null } = {},
): Promise<string> {
  const existing = await findGoennerInvoice(supabase, t);
  if (existing && existing !== "missing") {
    if (!opts.peek && t.memberId && !existing.member_id) {
      await supabase.from("invoices").update({ member_id: t.memberId }).eq("id", existing.id);
    }
    return existing.number;
  }
  if (opts.legacyNumber) return opts.legacyNumber;
  if (opts.peek) return peekInvoiceNumber(supabase);

  const number = await allocateInvoiceNumber(supabase);
  if (existing === "missing") return number;

  const tier = goennerMembershipTiers.find((x) => x.id === t.membershipId)?.title ?? "Gönnerbeitrag";
  const issue = todayIso();
  const due = new Date(`${issue}T12:00:00`);
  due.setDate(due.getDate() + 30);
  const total = Math.round(t.amountChf * 100) / 100;
  const { data: ins, error } = await supabase
    .from("invoices")
    .insert({
      number,
      member_id: t.memberId,
      inquiry_id: t.inquiryId,
      season: t.season,
      recipient_name: t.recipientName.slice(0, 200) || "Unbekannt",
      recipient_email: t.recipientEmail || "",
      year: Number(issue.slice(0, 4)),
      issue_date: issue,
      due_date: todayIso(due),
      items: [{ description: `${tier} ${t.season}`, quantity: 1, unit: "Jahr", unitPriceChf: total }],
      total_chf: total,
    })
    .select("id")
    .single();
  if (!error && ins) {
    await supabase.from("invoice_events").insert({ invoice_id: ins.id, kind: "erstellt", amount_chf: total });
    if (t.inquiryId) await supabase.from("goenner_inquiries").update({ invoice_number: number }).eq("id", t.inquiryId);
    return number;
  }
  // Gleichzeitig angelegt (eindeutiger Index): die vorhandene Rechnung verwenden
  const again = await findGoennerInvoice(supabase, t);
  return again && again !== "missing" ? again.number : number;
}

/** Kundennummer für die Anzeige, z. B. «Kd. 1001». Leer, solange Migration 035 fehlt. */
export function customerNoLabel(no: number | null | undefined): string {
  return no ? `Kd. ${no}` : "";
}
