import { variantTexts, type RechnungsArt, type RechnungsStatus } from "@/lib/goenner-mail-variants";
import { inquiryTierShort } from "@/content/goennerMemberships";
import { buildInvoiceQrPng, invoicePurpose, mailAmountChf } from "@/lib/goenner-mails";
import { readInvoiceBankConfig } from "@/lib/invoice-config";

/**
 * Rechnungs-Mail als .eml-Entwurf: zuerst «Hallo …» und ein Dankessatz, darunter die Rechnung
 * mit Betrag, Zahlungsdaten und Swiss-QR-Code, die PDF im Anhang.
 * Minimal gehalten: kein Logo, nur ein kleines QR-Bild, damit die Mail leicht bleibt.
 * Ein Doppelklick öffnet sie in Outlook, Thunderbird oder Apple Mail. Versendet wird nichts.
 */

const C = {
  ink: "#111111",
  ink2: "#3d3d3d",
  muted: "#8a8a85",
  hair: "#ebeae6",
  red: "#d71920",
  white: "#ffffff",
};

const SANS = `-apple-system, 'Segoe UI', Helvetica, Arial, sans-serif`;
const MONO = `Consolas, 'Courier New', monospace`;

function esc(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function chfAmount(amount: number): string {
  const [int, dec] = amount.toFixed(2).split(".");
  return `CHF ${int.replace(/\B(?=(\d{3})+(?!\d))/g, "’")}.${dec}`;
}

function formatIban(iban: string): string {
  return iban.replace(/\s+/g, "").replace(/(.{4})(?=.)/g, "$1 ");
}

function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] || "";
}

/** Heute + Tage als TT.MM.JJJJ (Zürcher Zeit) */
function dateInDays(days: number): string {
  const d = new Date(Date.now() + days * 86_400_000);
  return new Intl.DateTimeFormat("de-CH", { timeZone: "Europe/Zurich", day: "2-digit", month: "2-digit", year: "numeric" }).format(d);
}

type MailData = {
  first: string;
  thanks: string;
  outlook: string;
  season: number;
  item: string;
  amount: string;
  invoiceNumber: string;
  due: string;
  purpose: string;
  bank: { creditorName: string; street: string; cityLine: string; iban: string };
};

function row(label: string, value: string): string {
  return `<tr>
<td valign="top" width="120" style="padding:9px 12px 9px 0;border-top:1px solid ${C.hair};font-family:${SANS};font-size:13px;color:${C.muted};">${label}</td>
<td valign="top" style="padding:9px 0;border-top:1px solid ${C.hair};font-family:${SANS};font-size:14px;line-height:1.5;color:${C.ink};">${value}</td>
</tr>`;
}

const P = `margin:0 0 16px 0;font-family:${SANS};font-size:15px;line-height:1.6;color:${C.ink2};`;

function renderHtml(d: MailData): string {
  return `<!doctype html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Rechnung ${esc(d.invoiceNumber)}</title>
</head>
<body style="margin:0;padding:0;background:${C.white};">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.white};">
<tr><td style="padding:28px 22px;">
<table role="presentation" width="560" cellpadding="0" cellspacing="0" style="width:100%;max-width:560px;">

<tr><td>
<p style="${P}">Hallo ${esc(d.first)}</p>
<p style="${P}">${esc(d.thanks)}</p>
<p style="${P}">${esc(d.outlook)}</p>
<p style="${P}margin-bottom:22px;">Hier die Rechnung für die Saison ${d.season}, die PDF liegt bei.</p>
</td></tr>

<tr><td style="padding:0 0 4px 0;">
<div style="height:2px;width:36px;background:${C.red};margin:0 0 14px 0;"></div>
<div style="font-family:${SANS};font-size:12px;letter-spacing:0.08em;text-transform:uppercase;color:${C.muted};">Rechnung ${esc(d.invoiceNumber)}</div>
<div style="font-family:${SANS};font-size:28px;font-weight:700;color:${C.ink};margin:4px 0 2px 0;">${esc(d.amount)}</div>
<div style="font-family:${SANS};font-size:13px;color:${C.muted};">${esc(d.item)} · zahlbar bis ${esc(d.due)}</div>
</td></tr>

<tr><td style="padding:16px 0 0 0;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-bottom:1px solid ${C.hair};">
${row("Zahlbar an", `${esc(d.bank.creditorName)}, ${esc(d.bank.street)}, ${esc(d.bank.cityLine)}`)}
${row("IBAN", `<span style="font-family:${MONO};font-weight:700;">${esc(d.bank.iban)}</span>`)}
${row("Zahlungszweck", `<span style="color:${C.red};font-weight:700;">${esc(d.purpose)}</span>`)}
</table>
</td></tr>

<tr><td style="padding:18px 0 0 0;">
<table role="presentation" cellpadding="0" cellspacing="0"><tr>
<td valign="middle" style="padding:0 16px 0 0;"><img src="cid:mg-qr" alt="Swiss QR-Code" width="132" height="132" style="display:block;width:132px;height:132px;border:0;"></td>
<td valign="middle" style="font-family:${SANS};font-size:13px;line-height:1.5;color:${C.muted};">Mit der Banking-App scannen:<br>Betrag und Zahlungszweck sind ausgefüllt.</td>
</tr></table>
</td></tr>

<tr><td style="padding:26px 0 0 0;">
<p style="${P}margin:0;">Herzliche Grüsse<br><span style="color:${C.ink};">Mauro</span></p>
</td></tr>

<tr><td style="padding:26px 0 0 0;font-family:${SANS};font-size:12px;line-height:1.6;color:${C.muted};border-top:1px solid ${C.hair};">
<div style="padding-top:12px;">Mauro Gilardi · SwissPGA Professional · Bleikenstrasse 6d, 9630 Wattwil<br>
<a href="tel:+41766751199" style="color:${C.muted};text-decoration:none;">+41 76 675 11 99</a> · <a href="https://www.maurogilardi.ch" style="color:${C.red};text-decoration:none;">maurogilardi.ch</a></div>
</td></tr>

</table>
</td></tr>
</table>
</body>
</html>`;
}

function renderText(d: MailData): string {
  return [
    `Hallo ${d.first}`,
    "",
    d.thanks,
    "",
    d.outlook,
    "",
    `Hier die Rechnung für die Saison ${d.season}, die PDF liegt bei.`,
    "",
    `Rechnung ${d.invoiceNumber}`,
    `Betrag: ${d.amount}`,
    `${d.item}, zahlbar bis ${d.due}`,
    `Zahlbar an: ${d.bank.creditorName}, ${d.bank.street}, ${d.bank.cityLine}`,
    `IBAN: ${d.bank.iban}`,
    `Zahlungszweck: ${d.purpose}`,
    "",
    "Herzliche Grüsse",
    "Mauro",
    "",
    "Mauro Gilardi · SwissPGA Professional · Bleikenstrasse 6d, 9630 Wattwil",
    "+41 76 675 11 99 · maurogilardi.ch",
  ].join("\n");
}

const wrap76 = (b64: string) => b64.match(/.{1,76}/g)?.join("\r\n") ?? "";
const encodeHeader = (v: string) =>
  /^[\x20-\x7e]*$/.test(v) ? v : `=?UTF-8?B?${Buffer.from(v, "utf8").toString("base64")}?=`;

/** .eml mit Text- und HTML-Teil, QR-Code im Text und PDF-Anhang für die gewählte Saison. */
export async function buildGoennerInvoiceHtmlEml(
  row: {
    id: string;
    name: string;
    email: string;
    membership_id: string;
    invoice_number: string | null;
    amount_chf?: number | null;
    street?: string | null;
    postal_code?: string | null;
    city?: string | null;
  },
  season: number,
  variant: { art: RechnungsArt; status: RechnungsStatus } = { art: "goenner", status: "neu" },
): Promise<{ buffer: Buffer; filename: string }> {
  const bank = readInvoiceBankConfig();
  if (!bank) throw new Error("INVOICE_QR_IBAN ist nicht gesetzt.");

  // Chromium nur laden, wenn die PDF wirklich gebraucht wird
  const { buildGoennerInvoicePdf } = await import("@/lib/goenner-invoice-pdf");
  const { buffer: pdf } = await buildGoennerInvoicePdf(
    {
      id: row.id,
      membership_id: row.membership_id,
      name: row.name,
      email: row.email,
      street: row.street ?? null,
      postal_code: row.postal_code ?? null,
      city: row.city ?? null,
      payment_method: "rechnung",
      invoice_number: row.invoice_number,
      amount_chf: row.amount_chf ?? null,
      created_at: new Date().toISOString(),
    },
    season,
    variant,
  );

  const invoiceNumber = row.invoice_number ?? row.id;
  const first = firstName(row.name);
  const texts = variantTexts({
    art: variant.art,
    status: variant.status,
    season,
    first,
    tier: inquiryTierShort(row.membership_id),
  });
  const qrRow = {
    id: row.id,
    membership_id: row.membership_id,
    name: row.name,
    email: row.email,
    street: row.street ?? null,
    postal_code: row.postal_code ?? null,
    city: row.city ?? null,
    payment_method: "rechnung" as const,
    invoice_number: row.invoice_number,
    amount_chf: row.amount_chf ?? null,
  };
  const qr = await buildInvoiceQrPng(qrRow);
  const data: MailData = {
    first,
    thanks: texts.thanks,
    outlook: texts.outlook,
    season,
    item: texts.itemTitle,
    amount: chfAmount(mailAmountChf(row)),
    invoiceNumber,
    due: dateInDays(30),
    purpose: invoicePurpose({ ...row, invoice_number: row.invoice_number }),
    bank: {
      creditorName: bank.creditorName,
      street: bank.creditorStreet,
      cityLine: `${bank.creditorPostalCode} ${bank.creditorCity}`,
      iban: formatIban(bank.iban),
    },
  };

  const html = renderHtml(data).replace(/\r?\n/g, "\r\n");
  const text = renderText(data).replace(/\r?\n/g, "\r\n");
  const pdfName = `Rechnung-${invoiceNumber}.pdf`;

  // Aufbau, den alle gängigen Programme gleich zeigen (die PDF genau einmal als Anhang):
  // mixed → [ related → [ alternative → (Text, HTML), QR-Bild ], PDF ]
  const stamp = Date.now().toString(36);
  const m = `mg-${stamp}`;
  const rel = `mg-rel-${stamp}`;
  const alt = `mg-alt-${stamp}`;
  const lines = [
    "MIME-Version: 1.0",
    "X-Unsent: 1",
    `To: ${row.email}`,
    `Subject: ${encodeHeader(texts.subject)}`,
    `Content-Type: multipart/mixed; boundary="${m}"`,
    "",
    `--${m}`,
    `Content-Type: multipart/related; type="multipart/alternative"; boundary="${rel}"`,
    "",
    `--${rel}`,
    `Content-Type: multipart/alternative; boundary="${alt}"`,
    "",
    `--${alt}`,
    "Content-Type: text/plain; charset=UTF-8",
    "Content-Transfer-Encoding: base64",
    "",
    wrap76(Buffer.from(text, "utf8").toString("base64")),
    `--${alt}`,
    "Content-Type: text/html; charset=UTF-8",
    "Content-Transfer-Encoding: base64",
    "",
    wrap76(Buffer.from(html, "utf8").toString("base64")),
    `--${alt}--`,
    `--${rel}`,
    "Content-Type: image/png",
    "Content-Transfer-Encoding: base64",
    "Content-ID: <mg-qr>",
    "Content-Disposition: inline",
    "",
    wrap76(qr.toString("base64")),
    `--${rel}--`,
    `--${m}`,
    `Content-Type: application/pdf; name="${pdfName}"`,
    "Content-Transfer-Encoding: base64",
    `Content-Disposition: attachment; filename="${pdfName}"`,
    "",
    wrap76(pdf.toString("base64")),
    `--${m}--`,
    "",
  ];
  return {
    buffer: Buffer.from(lines.join("\r\n"), "utf8"),
    filename: `Entwurf-${invoiceNumber}.eml`,
  };
}
