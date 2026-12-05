import { NextResponse } from "next/server";
import { isAdminSession } from "@/lib/admin-auth";
import { addNewsletterContact } from "@/lib/beehiiv-admin";
import { isNewsletterEmailValid } from "@/lib/newsletter-subscribe";

/** Newsletter-Kontakt von Hand hinzufügen. Nur mit bestätigter Einwilligung der Person. */
export async function POST(request: Request) {
  if (!(await isAdminSession())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const email = String(body.email ?? "").trim().toLowerCase();
  if (!isNewsletterEmailValid(email)) return NextResponse.json({ error: "Ungültige E-Mail-Adresse." }, { status: 400 });
  if (body.consent !== true) return NextResponse.json({ error: "Ohne Einwilligung der Person kann ich niemanden eintragen." }, { status: 400 });
  const res = await addNewsletterContact({
    email,
    firstName: String(body.firstName ?? "").trim().slice(0, 80),
    lastName: String(body.lastName ?? "").trim().slice(0, 80),
    welcome: body.welcome === true,
  });
  if (!res.ok) return NextResponse.json({ error: res.error }, { status: 502 });
  return NextResponse.json({ ok: true });
}
