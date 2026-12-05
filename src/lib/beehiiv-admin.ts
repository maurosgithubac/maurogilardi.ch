/**
 * Newsletter-Kontakte im Admin: Beehiiv ist die Quelle. Schlüssel nur serverseitig.
 * @see https://developers.beehiiv.com/api-reference/subscriptions/index
 */
const API = "https://api.beehiiv.com/v2";

export type NewsletterContact = {
  id: string;
  email: string;
  status: string;
  created: string | null; // ISO
  firstName: string;
  lastName: string;
  source: string;
};

function creds() {
  const apiKey = process.env.BEEHIIV_API_KEY?.trim();
  const pub = process.env.BEEHIIV_PUBLICATION_ID?.trim();
  return apiKey && pub ? { apiKey, pub } : null;
}

type RawSub = {
  id: string;
  email: string;
  status?: string;
  created?: number;
  utm_source?: string;
  referring_site?: string;
  custom_fields?: { name?: string; value?: unknown }[];
};

function field(s: RawSub, name: string): string {
  const f = s.custom_fields?.find((c) => (c.name ?? "").toLowerCase() === name.toLowerCase());
  return typeof f?.value === "string" ? f.value : "";
}

/** Alle Abonnenten (bis 2000), neueste zuerst. null = Beehiiv nicht konfiguriert oder nicht erreichbar. */
export async function listNewsletterContacts(): Promise<{ contacts: NewsletterContact[]; error: string | null } | null> {
  const c = creds();
  if (!c) return null;
  const out: NewsletterContact[] = [];
  let cursor: string | null = null;
  try {
    for (let i = 0; i < 20; i++) {
      const qs = new URLSearchParams({ limit: "100", "expand[]": "custom_fields", order_by: "created", direction: "desc" });
      if (cursor) qs.set("cursor", cursor);
      const res = await fetch(`${API}/publications/${encodeURIComponent(c.pub)}/subscriptions?${qs}`, {
        headers: { Authorization: `Bearer ${c.apiKey}` },
        cache: "no-store",
      });
      if (!res.ok) return { contacts: out, error: `Beehiiv antwortet mit ${res.status}.` };
      const json = (await res.json()) as { data?: RawSub[]; has_more?: boolean; next_cursor?: string | null };
      for (const s of json.data ?? []) {
        out.push({
          id: s.id,
          email: s.email,
          status: s.status ?? "",
          created: typeof s.created === "number" ? new Date(s.created * 1000).toISOString() : null,
          firstName: field(s, "First Name"),
          lastName: field(s, "Last Name"),
          source: s.utm_source || s.referring_site || "",
        });
      }
      if (!json.has_more || !json.next_cursor) break;
      cursor = json.next_cursor;
    }
    return { contacts: out, error: null };
  } catch (e) {
    return { contacts: out, error: e instanceof Error ? e.message : "Beehiiv nicht erreichbar." };
  }
}

/** Kontakt hinzufügen (oder reaktivieren). Name als Custom Fields «First Name» / «Last Name». */
export async function addNewsletterContact(input: { email: string; firstName: string; lastName: string; welcome: boolean }) {
  const c = creds();
  if (!c) return { ok: false as const, error: "Beehiiv ist nicht konfiguriert." };
  const custom_fields = [
    input.firstName ? { name: "First Name", value: input.firstName } : null,
    input.lastName ? { name: "Last Name", value: input.lastName } : null,
  ].filter(Boolean);
  const res = await fetch(`${API}/publications/${encodeURIComponent(c.pub)}/subscriptions`, {
    method: "POST",
    headers: { Authorization: `Bearer ${c.apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      email: input.email,
      reactivate_existing: true,
      send_welcome_email: input.welcome,
      utm_source: "admin",
      utm_medium: "manual",
      custom_fields,
    }),
  });
  if (!res.ok) {
    const j = (await res.json().catch(() => ({}))) as { message?: string; errors?: { message?: string }[] };
    return { ok: false as const, error: j.message || j.errors?.[0]?.message || `Beehiiv antwortet mit ${res.status}.` };
  }
  return { ok: true as const };
}
