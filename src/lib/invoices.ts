/**
 * Rechnungsverlauf (Migration 032): gespeicherte Rechnungen, Status und Ereignisse.
 * Fehlt die Tabelle noch, laufen Rechnung erstellen und PDF wie bisher; nur der Verlauf bleibt leer.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import type { FlexInvoiceInput } from "@/lib/flex-invoice";

export type InvoiceStatus = "entwurf" | "versendet" | "teilbezahlt" | "bezahlt" | "storniert" | "abgeschrieben";
export type InvoiceEventKind = "erstellt" | "versendet" | "erinnert" | "gemahnt" | "zahlung" | "storniert" | "notiz";

export type InvoiceRow = {
  id: string;
  number: string;
  member_id: string | null;
  contact_id: string | null;
  recipient_name: string;
  recipient_email: string;
  year: number;
  issue_date: string;
  due_date: string;
  items: { description: string; quantity: number; unit: string; unitPriceChf: number }[];
  total_chf: number;
  status: InvoiceStatus;
  reminder_level: number;
  note: string | null;
  /** Gönner-Jahresrechnung: Saison (Migration 035) */
  season?: number | null;
  created_at: string;
  updated_at: string;
};

export type InvoiceEventRow = {
  id: string;
  invoice_id: string;
  kind: InvoiceEventKind;
  amount_chf: number | null;
  note: string | null;
  created_at: string;
};

/** Anzeige-Status: «überfällig» wird aus Fälligkeit abgeleitet, nicht gespeichert. */
export type DisplayStatus = InvoiceStatus | "ueberfaellig";

export const STATUS_LABEL: Record<DisplayStatus, string> = {
  entwurf: "Entwurf",
  versendet: "Versendet",
  teilbezahlt: "Teilbezahlt",
  bezahlt: "Bezahlt",
  storniert: "Storniert",
  abgeschrieben: "Abgeschrieben",
  ueberfaellig: "Überfällig",
};

export const STATUS_TONE: Record<DisplayStatus, "muted" | "ink" | "warn" | "ok" | "err" | "red"> = {
  entwurf: "muted",
  versendet: "ink",
  teilbezahlt: "warn",
  bezahlt: "ok",
  storniert: "muted",
  abgeschrieben: "muted",
  ueberfaellig: "err",
};

export const EVENT_LABEL: Record<InvoiceEventKind, string> = {
  erstellt: "Rechnung erstellt",
  versendet: "Als versendet markiert",
  erinnert: "Zahlungserinnerung",
  gemahnt: "Mahnung",
  zahlung: "Zahlung erfasst",
  storniert: "Storniert",
  notiz: "Notiz",
};

export function todayIso(now = new Date()): string {
  const d = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
  return d.toISOString().slice(0, 10);
}

export function displayStatus(inv: Pick<InvoiceRow, "status" | "due_date">, today = todayIso()): DisplayStatus {
  if ((inv.status === "versendet" || inv.status === "teilbezahlt") && inv.due_date < today) return "ueberfaellig";
  return inv.status;
}

export function paidAmount(events: InvoiceEventRow[]): number {
  return events.filter((e) => e.kind === "zahlung").reduce((s, e) => s + Number(e.amount_chf || 0), 0);
}

/** "05.12.2026" → "2026-12-05"; leer/ungültig → null */
export function chToIso(v: string): string | null {
  const m = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(v.trim());
  if (!m) return null;
  return `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
}

export function isMissingInvoicesTable(message: string | undefined | null): boolean {
  return Boolean(message && /invoices|invoice_events|relation .* does not exist|schema cache/i.test(message));
}

/**
 * Rechnung beim Erstellen des PDFs speichern (oder bei gleicher Nummer aktualisieren).
 * Gibt false zurück, wenn die Tabelle fehlt oder das Speichern scheitert; das PDF wird trotzdem geliefert.
 */
export async function recordInvoice(
  supabase: SupabaseClient,
  inv: FlexInvoiceInput,
  link: { source?: unknown; key?: unknown },
): Promise<boolean> {
  try {
    const issue = chToIso(inv.invoiceDate) ?? todayIso();
    const dueFallback = new Date(`${issue}T12:00:00`);
    dueFallback.setDate(dueFallback.getDate() + 30);
    const due = chToIso(inv.dueDate) ?? todayIso(dueFallback);
    const total = Math.round(inv.items.reduce((s, it) => s + (Number(it.quantity) || 0) * (Number(it.unitPriceChf) || 0), 0) * 100) / 100;
    const key = typeof link.key === "string" && /^[0-9a-f-]{36}$/i.test(link.key) ? link.key : null;
    const row = {
      number: inv.invoiceNumber.trim(),
      member_id: link.source === "members" ? key : null,
      contact_id: link.source === "contacts" ? key : null,
      recipient_name: (inv.recipient.organization || inv.recipient.name || "Unbekannt").slice(0, 200),
      recipient_email: inv.recipient.email || "",
      year: Number(issue.slice(0, 4)),
      issue_date: issue,
      due_date: due,
      items: inv.items,
      total_chf: total,
      note: inv.note || null,
      updated_at: new Date().toISOString(),
    };
    const existing = await supabase.from("invoices").select("id").eq("number", row.number).maybeSingle();
    if (existing.error) return false;
    if (existing.data) {
      const up = await supabase.from("invoices").update(row).eq("id", existing.data.id);
      return !up.error;
    }
    const ins = await supabase.from("invoices").insert(row).select("id").single();
    if (ins.error || !ins.data) return false;
    await supabase.from("invoice_events").insert({ invoice_id: ins.data.id, kind: "erstellt", amount_chf: total });
    return true;
  } catch {
    return false;
  }
}
