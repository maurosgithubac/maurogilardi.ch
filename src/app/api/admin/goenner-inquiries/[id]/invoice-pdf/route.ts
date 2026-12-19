import { artFor } from "@/lib/goenner-mail-variants";
import { parseSeason } from "@/lib/goenner-invoice-mail";
import { NextResponse } from "next/server";
import { isAdminSession } from "@/lib/admin-auth";
import { createSupabaseUserServerClient } from "@/lib/supabase/user-server";
import { mailAmountChf } from "@/lib/goenner-mails";
import { ensureGoennerInvoiceNumber } from "@/lib/invoice-numbers";
import { buildGoennerInvoicePdf, type InvoicePdfRow } from "@/lib/goenner-invoice-pdf";

export const maxDuration = 60;

function validId(id: string) {
  return /^[0-9a-f-]{36}$/i.test(id);
}

/** PDF-Rechnung einer Anfrage (Zahlungsart Rechnung), zum Herunterladen im Admin. */
export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!(await isAdminSession())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  if (!validId(id)) {
    return NextResponse.json({ error: "Ungültige ID." }, { status: 400 });
  }

  const supabase = await createSupabaseUserServerClient();
  const { data, error } = await supabase
    .from("goenner_inquiries")
    .select("id,membership_id,name,email,street,postal_code,city,payment_method,invoice_number,amount_chf,created_at")
    .eq("id", id)
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  if (!data) {
    return NextResponse.json({ error: "Anfrage nicht gefunden." }, { status: 404 });
  }

  const row = data as InvoicePdfRow & { payment_method: string | null };
  if (row.payment_method !== "rechnung") {
    return NextResponse.json(
      { error: "Für diese Anfrage gibt es keine Rechnung (Zahlungsart Rechnung fehlt)." },
      { status: 400 },
    );
  }

  // Eine Rechnungsnummer pro Anfrage und Saison: beim ersten Mal gezogen und gespeichert, danach dieselbe.
  try {
    row.invoice_number = await ensureGoennerInvoiceNumber(
      supabase,
      {
        memberId: null,
        inquiryId: row.id,
        season: parseSeason(request.url),
        recipientName: row.name,
        recipientEmail: row.email ?? "",
        membershipId: row.membership_id,
        amountChf: mailAmountChf(row),
      },
      { peek: false, legacyNumber: row.invoice_number },
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Rechnungsnummer konnte nicht ermittelt werden.";
    return NextResponse.json({ error: message }, { status: 500 });
  }

  try {
    const u = new URL(request.url);
    const variant = {
      art: (u.searchParams.get("art") as "goenner" | "sponsor" | "partner" | null) ?? artFor(row.membership_id, (row as { category?: string | null }).category),
      status: u.searchParams.get("status") === "bestand" ? ("bestand" as const) : ("neu" as const),
    };
    const { buffer, filename } = await buildGoennerInvoicePdf(row, parseSeason(request.url), variant);
    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="Rechnung.pdf"; filename*=UTF-8''${encodeURIComponent(filename)}`,
        "Cache-Control": "no-store",
        ...(row.invoice_number ? { "X-Invoice-Number": row.invoice_number } : {}),
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "PDF konnte nicht erstellt werden.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
