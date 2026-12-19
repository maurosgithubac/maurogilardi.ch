import { artFor } from "@/lib/goenner-mail-variants";
import { NextResponse } from "next/server";
import { isAdminSession } from "@/lib/admin-auth";
import { mailAmountChf } from "@/lib/goenner-mails";
import { ensureGoennerInvoiceNumber } from "@/lib/invoice-numbers";
import { loadAmountChanges } from "@/lib/goenner-amounts";
import { expectedChfForYear } from "@/lib/goenner-finance";
import { buildGoennerInvoiceEml, buildGoennerTwintEml } from "@/lib/goenner-eml";
import { buildGoennerInvoiceMailText, parseSeason } from "@/lib/goenner-invoice-mail";
import { buildGoennerInvoiceHtmlEml } from "@/lib/goenner-invoice-html-mail";
import type { InvoicePdfRow } from "@/lib/goenner-invoice-pdf";
import { createSupabaseUserServerClient } from "@/lib/supabase/user-server";

export const maxDuration = 60;

function validId(id: string) {
  return /^[0-9a-f-]{36}$/i.test(id);
}

/** Outlook-Entwurf (.eml) mit Dankesnachricht und Rechnung eines Gönners. */
export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!(await isAdminSession())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  if (!validId(id)) {
    return NextResponse.json({ error: "Ungültige ID." }, { status: 400 });
  }

  const supabase = await createSupabaseUserServerClient();
  const { data: member, error: memberError } = await supabase
    .from("goenner_members")
    .select("id,name,email,street,postal_code,city,membership_id,annual_amount_chf,inquiry_id,category,contribution_type,member_since")
    .eq("id", id)
    .maybeSingle();

  if (memberError) return NextResponse.json({ error: memberError.message }, { status: 500 });
  if (!member) return NextResponse.json({ error: "Gönner nicht gefunden." }, { status: 404 });
  if (!member.email) return NextResponse.json({ error: "Dieser Gönner hat keine E-Mail-Adresse." }, { status: 400 });

  const u = new URL(request.url);
  const season = parseSeason(request.url);
  // Betrag dieser Saison: berücksichtigt «ab 2027 gebe ich 1000» (Migration 034)
  const seasonAmount = expectedChfForYear(member, season, await loadAmountChanges(supabase, member.id)) || member.annual_amount_chf;
  const twint = u.searchParams.get("type") === "twint";
  // TWINT braucht keine Rechnungsnummer; die Mail-Vorschau (format=json) verbraucht keine.
  let invoiceNumber: string | null = null;
  if (!twint) {
    try {
      invoiceNumber = await ensureGoennerInvoiceNumber(
        supabase,
        {
          memberId: member.id,
          inquiryId: member.inquiry_id,
          season,
          recipientName: member.name,
          recipientEmail: member.email,
          membershipId: member.membership_id,
          amountChf: mailAmountChf({ membership_id: member.membership_id, amount_chf: seasonAmount }),
        },
        { peek: u.searchParams.get("format") === "json" },
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Rechnungsnummer konnte nicht ermittelt werden.";
      return NextResponse.json({ error: message }, { status: 500 });
    }
  }

  const row: InvoicePdfRow = {
    id: member.id,
    membership_id: member.membership_id,
    name: member.name,
    email: member.email,
    street: member.street,
    postal_code: member.postal_code,
    city: member.city,
    payment_method: null,
    invoice_number: invoiceNumber,
    amount_chf: seasonAmount ?? null,
    created_at: new Date().toISOString(),
  };

  if (u.searchParams.get("format") === "json") {
    const mail = buildGoennerInvoiceMailText(season, row);
    return NextResponse.json(mail);
  }

  try {
    const variant = {
      art: (u.searchParams.get("art") as "goenner" | "sponsor" | "partner" | null) ?? artFor(row.membership_id, member.category),
      status: u.searchParams.get("status") === "bestand" ? ("bestand" as const) : ("neu" as const),
    };
    const { buffer, filename } = twint ? buildGoennerTwintEml(row) : await buildGoennerInvoiceHtmlEml(row, season, variant);
    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": "message/rfc822",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
        ...(row.invoice_number ? { "X-Invoice-Number": row.invoice_number } : {}),
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Entwurf konnte nicht erstellt werden.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
