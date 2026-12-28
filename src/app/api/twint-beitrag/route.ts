import { NextResponse } from "next/server";
import { siteContent } from "@/content/siteContent";
import { createResendClient } from "@/lib/resend";
import { isValidEmail } from "@/lib/email";
import { readEnv } from "@/lib/env";

function clean(value: unknown, max: number): string {
  return typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, max) : "";
}

/** Freiwillige Angaben vor einem freien TWINT-Beitrag: geht nur als Mail an Mauro, ohne Eintrag in der Datenbank. */
export async function POST(request: Request) {
  let body: { name?: unknown; email?: unknown } | null;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Ungültige Anfrage." }, { status: 400 });
  }

  const name = clean(body?.name, 200);
  const email = clean(body?.email, 254).toLowerCase();
  if (!name && !email) {
    return NextResponse.json({ error: "Keine Angaben." }, { status: 400 });
  }
  if (email && !isValidEmail(email)) {
    return NextResponse.json({ error: "Bitte gib eine gültige E-Mail ein." }, { status: 400 });
  }

  try {
    const { error } = await createResendClient().emails.send({
      from: readEnv("RESEND_FROM_EMAIL"),
      to: [process.env.GOENNER_INQUIRY_ADMIN_NOTIFY_EMAIL?.trim() || siteContent.contact.email],
      ...(email ? { replyTo: email } : {}),
      subject: `Freier TWINT-Beitrag: ${name || email}`,
      text: [
        "Jemand hat auf der Website den freien TWINT-Beitrag geöffnet und diese Angaben gemacht:",
        "",
        `Name: ${name || "-"}`,
        `E-Mail: ${email || "-"}`,
        `Zeit: ${new Date().toLocaleString("de-CH", { timeZone: "Europe/Zurich" })}`,
        "",
        "Ob und wie viel bezahlt wurde, siehst du im RaiseNow Hub.",
      ].join("\n"),
    });
    if (error) throw new Error(error.message);
    return NextResponse.json({ ok: true });
  } catch (mailError) {
    console.error("twint-beitrag email failed", mailError);
    return NextResponse.json({ error: "Senden fehlgeschlagen." }, { status: 500 });
  }
}
