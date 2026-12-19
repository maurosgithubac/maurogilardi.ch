import { NextResponse } from "next/server";
import { isAdminSession } from "@/lib/admin-auth";
import { parseFlexInput } from "@/lib/flex-invoice";
import { buildFlexInvoicePdf } from "@/lib/flex-invoice-pdf";
import { allocateInvoiceNumber } from "@/lib/invoice-numbers";
import { recordInvoice } from "@/lib/invoices";
import { createSupabaseUserServerClient } from "@/lib/supabase/user-server";

export const maxDuration = 60;

/** PDF herunterladen. Es wird nichts versendet. */
export async function POST(request: Request) {
  if (!(await isAdminSession())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Ungültige Eingabe." }, { status: 400 });
  }
  // Ohne Nummer: erst alles prüfen, dann die nächste fortlaufende Nummer ziehen (keine Lücken bei Fehleingaben)
  const auto = !String(body.invoiceNumber ?? "").trim();
  const parsed = parseFlexInput(auto ? { ...body, invoiceNumber: "auto" } : body);
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
  const supabase = await createSupabaseUserServerClient();
  if (auto) parsed.value.invoiceNumber = await allocateInvoiceNumber(supabase);
  try {
    const pdf = await buildFlexInvoicePdf(parsed.value);
    const safe = parsed.value.invoiceNumber.replace(/[^\w.-]+/g, "-");
    // Im Rechnungsverlauf speichern (Migration 032). Scheitert das, kommt das PDF trotzdem.
    const link = (body.link ?? {}) as { source?: unknown; key?: unknown };
    const recorded = await recordInvoice(supabase, parsed.value, link);
    return new NextResponse(new Uint8Array(pdf), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="Rechnung-${safe}.pdf"`,
        "Cache-Control": "no-store",
        "X-Invoice-Recorded": recorded ? "1" : "0",
        "X-Invoice-Number": parsed.value.invoiceNumber,
      },
    });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "PDF konnte nicht erstellt werden." }, { status: 500 });
  }
}
