import { NextResponse } from "next/server";
import { isAdminSession } from "@/lib/admin-auth";
import { paidAmount, todayIso, type InvoiceEventKind, type InvoiceEventRow, type InvoiceRow } from "@/lib/invoices";
import { createSupabaseUserServerClient } from "@/lib/supabase/user-server";

const METHODS = new Set(["twint", "bank", "cash", "other"]);
type Action = "versendet" | "erinnert" | "gemahnt" | "zahlung" | "storniert" | "notiz" | "wieder_offen";

/** Aktion auf einer Rechnung: Status setzen, Zahlung erfassen, Notiz. Jede Aktion landet im Verlauf. */
export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!(await isAdminSession())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await context.params;
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Ungültige Eingabe." }, { status: 400 });
  }
  const action = String(body.action ?? "") as Action;
  const note = String(body.note ?? "").trim().slice(0, 500) || null;
  const supabase = await createSupabaseUserServerClient();

  const invRes = await supabase.from("invoices").select("*").eq("id", id).maybeSingle();
  if (invRes.error || !invRes.data) return NextResponse.json({ error: invRes.error?.message ?? "Rechnung nicht gefunden." }, { status: 404 });
  const inv = invRes.data as InvoiceRow;
  const evRes = await supabase.from("invoice_events").select("*").eq("invoice_id", id);
  const events = (evRes.data ?? []) as InvoiceEventRow[];

  const patch: Partial<InvoiceRow> & { updated_at: string } = { updated_at: new Date().toISOString() };
  let kind: InvoiceEventKind;
  let amount: number | null = null;
  let paidOnForEvent: string | null = null;

  switch (action) {
    case "versendet":
      kind = "versendet";
      if (inv.status === "entwurf") patch.status = "versendet";
      break;
    case "erinnert":
      kind = "erinnert";
      patch.reminder_level = Math.max(inv.reminder_level, 1);
      break;
    case "gemahnt":
      kind = "gemahnt";
      patch.reminder_level = 2;
      break;
    case "storniert":
      kind = "storniert";
      patch.status = "storniert";
      break;
    case "wieder_offen":
      kind = "notiz";
      patch.status = paidAmount(events) > 0 ? "teilbezahlt" : "versendet";
      break;
    case "notiz":
      if (!note) return NextResponse.json({ error: "Notiz ist leer." }, { status: 400 });
      kind = "notiz";
      break;
    case "zahlung": {
      kind = "zahlung";
      amount = Math.round(Number(String(body.amount ?? "").replace(/[’'\s]/g, "").replace(",", ".")) * 100) / 100;
      if (!Number.isFinite(amount) || amount <= 0 || amount > 1_000_000) return NextResponse.json({ error: "Ungültiger Betrag." }, { status: 400 });
      const method = String(body.method || "bank");
      if (!METHODS.has(method)) return NextResponse.json({ error: "Ungültige Zahlungsart." }, { status: 400 });
      const paidOn = /^\d{4}-\d{2}-\d{2}$/.test(String(body.date ?? "")) ? String(body.date) : todayIso();
      // Bei Gönnern zählt die Zahlung auch in Matrix, Cockpit und Mitgliederliste
      if (inv.member_id) {
        const base = {
          member_id: inv.member_id,
          amount_chf: amount,
          paid_on: paidOn,
          method,
          note: `Rechnung ${inv.number}`,
          invoice_id: inv.id,
        };
        // Gönner-Jahresrechnung: Zahlung zählt für die Saison der Rechnung, auch wenn im Dezember davor bezahlt
        const season = inv.season && inv.season !== Number(paidOn.slice(0, 4)) ? inv.season : null;
        let pay = await supabase.from("goenner_payments").insert(season ? { ...base, year: season } : base);
        if (pay.error && season && /generated/i.test(pay.error.message)) pay = await supabase.from("goenner_payments").insert(base);
        if (pay.error) return NextResponse.json({ error: pay.error.message }, { status: 500 });
      }
      paidOnForEvent = paidOn;
      const paid = paidAmount(events) + amount;
      patch.status = paid >= Number(inv.total_chf) - 0.005 ? "bezahlt" : "teilbezahlt";
      break;
    }
    default:
      return NextResponse.json({ error: "Unbekannte Aktion." }, { status: 400 });
  }

  const up = await supabase.from("invoices").update(patch).eq("id", id);
  if (up.error) return NextResponse.json({ error: up.error.message }, { status: 500 });
  const evRow = { invoice_id: id, kind, amount_chf: amount, note: action === "wieder_offen" ? `Wieder offen${note ? `: ${note}` : ""}` : note };
  // Zahlungsdatum fürs Budget (Migration 034); ohne die Spalte ohne Datum speichern
  let ev = await supabase.from("invoice_events").insert(paidOnForEvent ? { ...evRow, paid_on: paidOnForEvent } : evRow).select("*").single();
  if (ev.error && paidOnForEvent && /paid_on/i.test(ev.error.message)) {
    ev = await supabase.from("invoice_events").insert(evRow).select("*").single();
  }
  if (ev.error) return NextResponse.json({ error: ev.error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
