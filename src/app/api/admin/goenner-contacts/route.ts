import { NextResponse } from "next/server";
import { contributionTypeLabel, inquiryTierLabel, memberCategoryLabel } from "@/content/goennerMemberships";
import { isAdminSession } from "@/lib/admin-auth";
import {
  expectedAnnualChf,
  formatDateCh,
  sumPaymentsTotal,
  type GoennerMemberRow,
  type GoennerPaymentRow,
} from "@/lib/goenner-finance";
import { createSupabaseUserServerClient } from "@/lib/supabase/user-server";

type ContactRow = GoennerMemberRow & {
  lastPayment: GoennerPaymentRow | null;
  totalChf: number;
  paymentCount: number;
};

/** Zelle für Excel-CSV (Semikolon, Anführungszeichen escapen) */
function cell(value: string | number | null | undefined): string {
  const s = value == null ? "" : String(value);
  return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

const chf = (n: number) => n.toFixed(2);

/** Text für vCard-Felder: Backslash, Komma, Semikolon und Zeilenumbrüche escapen */
function vc(value: string | null | undefined): string {
  return (value ?? "")
    .replace(/\\/g, "\\\\")
    .replace(/\r?\n/g, "\\n")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;");
}

/** Zeilen über 75 Zeichen nach RFC 6350 falten (Folgezeile beginnt mit Leerzeichen) */
function fold(line: string): string {
  const chars = [...line];
  if (chars.length <= 75) return line;
  const parts: string[] = [];
  for (let i = 0; i < chars.length; i += 74) parts.push(chars.slice(i, i + 74).join(""));
  return parts.join("\r\n ");
}

function fileSlug(name: string): string {
  return name.replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "") || "kontakt";
}

function lastPaymentText(c: ContactRow): string {
  return c.lastPayment ? `CHF ${chf(Number(c.lastPayment.amount_chf))} am ${formatDateCh(c.lastPayment.paid_on)}` : "noch keine Zahlung";
}

function toVcard(c: ContactRow): string {
  const name = c.name.trim();
  const space = name.lastIndexOf(" ");
  const given = space > 0 ? name.slice(0, space) : name;
  const family = space > 0 ? name.slice(space + 1) : "";
  const note = [
    c.customer_no ? `Kundennummer: ${c.customer_no}` : "",
    `Kategorie: ${memberCategoryLabel(c.category)}`,
    `Stufe: ${inquiryTierLabel(c.membership_id)}`,
    `Leistung: ${contributionTypeLabel(c.contribution_type)}`,
    `Jahresbetrag: CHF ${chf(expectedAnnualChf(c))}`,
    `Letzter Beitrag: ${lastPaymentText(c)}`,
    `Total bezahlt: CHF ${chf(c.totalChf)} (${c.paymentCount} Zahlungen)`,
    c.member_since ? `Mitglied seit: ${formatDateCh(c.member_since)}` : "",
    `Aktiv: ${c.active ? "ja" : "nein"}`,
    c.notes ? `Notizen: ${c.notes}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  const lines = [
    "BEGIN:VCARD",
    "VERSION:3.0",
    `N:${vc(family)};${vc(given)};;;`,
    `FN:${vc(name)}`,
    c.organization ? `ORG:${vc(c.organization)}` : "",
    c.email ? `EMAIL;TYPE=INTERNET:${vc(c.email)}` : "",
    c.phone ? `TEL;TYPE=CELL:${vc(c.phone)}` : "",
    c.street || c.postal_code || c.city ? `ADR;TYPE=HOME:;;${vc(c.street)};${vc(c.city)};;${vc(c.postal_code)};Schweiz` : "",
    `CATEGORIES:${vc(memberCategoryLabel(c.category))}`,
    `NOTE:${vc(note)}`,
    "END:VCARD",
  ].filter(Boolean);
  return lines.map(fold).join("\r\n");
}

function toCsv(rows: ContactRow[]): string {
  const header = [
    "Kundennummer",
    "Name",
    "Organisation",
    "Kategorie",
    "Stufe",
    "Leistung",
    "Jahresbetrag CHF",
    "Letzter Beitrag CHF",
    "Letzter Beitrag am",
    "Letzter Beitrag für Jahr",
    "Total bezahlt CHF",
    "Anzahl Zahlungen",
    "Mitglied seit",
    "E-Mail",
    "Telefon",
    "Strasse",
    "PLZ",
    "Ort",
    "Aktiv",
    "Auf Website",
    "Notizen",
  ];
  const lines = rows.map((c) =>
    [
      c.customer_no ?? "",
      c.name,
      c.organization,
      memberCategoryLabel(c.category),
      inquiryTierLabel(c.membership_id),
      contributionTypeLabel(c.contribution_type),
      chf(expectedAnnualChf(c)),
      c.lastPayment ? chf(Number(c.lastPayment.amount_chf)) : "",
      c.lastPayment ? formatDateCh(c.lastPayment.paid_on) : "",
      c.lastPayment?.year ?? "",
      chf(c.totalChf),
      c.paymentCount,
      formatDateCh(c.member_since),
      c.email,
      c.phone,
      c.street,
      c.postal_code,
      c.city,
      c.active ? "ja" : "nein",
      c.wall_visible === undefined ? "" : c.wall_visible ? "ja" : "nein",
      c.notes,
    ]
      .map(cell)
      .join(";"),
  );
  // BOM, damit Excel Umlaute korrekt erkennt
  return "\uFEFF" + [header.map(cell).join(";"), ...lines].join("\r\n");
}

/**
 * Kontakt-Export der Gönner, Sponsoren und Partner mit Kategorie und letztem Beitrag.
 * ?format=csv (Excel) oder ?format=vcf (Kontakte-App, Outlook); mit ?id=… nur ein Kontakt.
 * Reiner Download, löst nichts aus.
 */
export async function GET(request: Request) {
  if (!(await isAdminSession())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const params = new URL(request.url).searchParams;
  const format = params.get("format") === "vcf" ? "vcf" : "csv";
  const id = params.get("id");
  if (id && !/^[0-9a-f-]{36}$/i.test(id)) {
    return NextResponse.json({ error: "Ungültige ID." }, { status: 400 });
  }

  const supabase = await createSupabaseUserServerClient();
  let membersQuery = supabase.from("goenner_members").select("*").order("name", { ascending: true });
  let paymentsQuery = supabase.from("goenner_payments").select("*");
  if (id) {
    membersQuery = membersQuery.eq("id", id);
    paymentsQuery = paymentsQuery.eq("member_id", id);
  }
  const [{ data: members, error: mErr }, { data: payments, error: pErr }] = await Promise.all([membersQuery, paymentsQuery]);
  if (mErr || pErr) {
    return NextResponse.json({ error: (mErr || pErr)!.message }, { status: 500 });
  }
  const allMembers = (members ?? []) as GoennerMemberRow[];
  if (id && allMembers.length === 0) {
    return NextResponse.json({ error: "Kontakt nicht gefunden." }, { status: 404 });
  }

  const allPayments = (payments ?? []) as GoennerPaymentRow[];
  const rows: ContactRow[] = allMembers.map((m) => {
    const mine = allPayments.filter((p) => p.member_id === m.id);
    const lastPayment = [...mine].sort((a, b) => b.paid_on.localeCompare(a.paid_on))[0] ?? null;
    return { ...m, lastPayment, totalChf: sumPaymentsTotal(mine), paymentCount: mine.length };
  });

  const today = new Date().toISOString().slice(0, 10);
  const base = id ? `Kontakt-${fileSlug(rows[0].name)}` : `goenner-kontakte-${today}`;
  const body = format === "vcf" ? rows.map(toVcard).join("\r\n") + "\r\n" : toCsv(rows);

  return new NextResponse(body, {
    headers: {
      "Content-Type": format === "vcf" ? "text/vcard; charset=utf-8" : "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${base.replace(/[^\x20-\x7e]/g, "_")}.${format}"; filename*=UTF-8''${encodeURIComponent(base)}.${format}`,
      "Cache-Control": "no-store",
    },
  });
}
