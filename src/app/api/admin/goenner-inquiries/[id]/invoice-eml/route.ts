import { artFor } from "@/lib/goenner-mail-variants";
import { NextResponse } from "next/server";
import { isAdminSession } from "@/lib/admin-auth";
import { createSupabaseUserServerClient } from "@/lib/supabase/user-server";
import { mailAmountChf } from "@/lib/goenner-mails";
import { ensureGoennerInvoiceNumber } from "@/lib/invoice-numbers";
import {
  buildGoennerInvoiceEml,
  buildGoennerTwintEml,
} from "@/lib/goenner-eml";
import {
  buildGoennerInvoiceMailText,
  parseSeason,
} from "@/lib/goenner-invoice-mail";
import { buildGoennerInvoiceHtmlEml } from "@/lib/goenner-invoice-html-mail";
import type { InvoicePdfRow } from "@/lib/goenner-invoice-pdf";

export const maxDuration = 60;

function validId(id: string) {
  return /^[0-9a-f-]{36}$/i.test(id);
}

/** Outlook-Entwurf (.eml) mit Dankesnachricht und Rechnung einer Anfrage. */
export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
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
    .select(
      "id,membership_id,name,email,street,postal_code,city,payment_method,invoice_number,amount_chf,created_at",
    )
    .eq("id", id)
    .maybeSingle();

  if (error)
    return NextResponse.json({ error: error.message }, { status: 500 });
  if (!data)
    return NextResponse.json(
      { error: "Anfrage nicht gefunden." },
      { status: 404 },
    );

  const row = data as InvoicePdfRow & { payment_method: string | null };
  if (row.payment_method !== "rechnung") {
    return NextResponse.json(
      {
        error:
          "Für diese Anfrage gibt es keine Rechnung (Zahlungsart Rechnung fehlt).",
      },
      { status: 400 },
    );
  }

  const isTwint = new URL(request.url).searchParams.get("type") === "twint";
  // Eine Rechnungsnummer pro Anfrage und Saison: beim ersten Mal gezogen und gespeichert, danach dieselbe.
  if (!isTwint) {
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
        {
          peek: new URL(request.url).searchParams.get("format") === "json",
          legacyNumber: row.invoice_number,
        },
      );
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Rechnungsnummer konnte nicht ermittelt werden.";
      return NextResponse.json({ error: message }, { status: 500 });
    }
  }

  if (new URL(request.url).searchParams.get("format") === "json") {
    const mail = buildGoennerInvoiceMailText(parseSeason(request.url), row);
    return NextResponse.json(mail);
  }

  try {
    const u = new URL(request.url);
    const variant = {
      art:
        (u.searchParams.get("art") as
          "goenner" | "sponsor" | "partner" | null) ??
        artFor(
          row.membership_id,
          (row as { category?: string | null }).category,
        ),
      status:
        u.searchParams.get("status") === "bestand"
          ? ("bestand" as const)
          : ("neu" as const),
    };
    const twint = u.searchParams.get("type") === "twint";
    const { buffer, filename } = twint
      ? buildGoennerTwintEml(row)
      : await buildGoennerInvoiceHtmlEml(
          row,
          parseSeason(request.url),
          variant,
        );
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
    const message =
      err instanceof Error
        ? err.message
        : "Entwurf konnte nicht erstellt werden.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
