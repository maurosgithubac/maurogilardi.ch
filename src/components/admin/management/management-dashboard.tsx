"use client";

import Link from "next/link";
import { IconArrowRight, IconCalendar, IconFile, IconFlag, IconInbox, IconMail, IconPlus, IconUsers } from "@/components/admin/admin-icons";
import { dateCh } from "@/components/admin/admin-ui";
import { AdminPageHeader } from "@/components/admin/ui/admin-page-header";
import { adminMembershipOptions } from "@/content/goennerMemberships";
import type { NewsletterStats } from "@/lib/beehiiv-stats";
import type { UpcomingEvent } from "@/lib/kalender-upcoming";
import type { GoennerInquiryRow } from "@/types/content";

export type MgmtTournament = { title: string; event_date: string; status: string; invited: number; responded: number; clinic: number; round: number; dinner: number };
export type MgmtPost = { id: string; slug: string; title: string; published: boolean; created_at: string };

const MONTHS = ["Jan", "Feb", "Mär", "Apr", "Mai", "Jun", "Jul", "Aug", "Sep", "Okt", "Nov", "Dez"];
const tierTitle = (id: string) => adminMembershipOptions.find((o) => o.id === id)?.title ?? id;

function daysUntil(iso: string): number {
  const now = new Date();
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return Math.round((Date.UTC(y, m - 1, d) - today) / 86_400_000);
}

function range(e: UpcomingEvent) {
  const [, m1, d1] = e.start_date.split("-").map(Number);
  if (!e.end_date || e.end_date === e.start_date) return `${d1}. ${MONTHS[m1 - 1]}`;
  const [, m2, d2] = e.end_date.split("-").map(Number);
  return m1 === m2 ? `${d1}.–${d2}. ${MONTHS[m1 - 1]}` : `${d1}. ${MONTHS[m1 - 1]} – ${d2}. ${MONTHS[m2 - 1]}`;
}

function greeting() {
  const h = new Date().getHours();
  return h < 11 ? "Guten Morgen" : h < 18 ? "Hallo" : "Guten Abend";
}

export function ManagementDashboard({
  events,
  inquiries,
  tournament,
  posts,
  newsletter,
  community,
}: {
  events: UpcomingEvent[];
  inquiries: GoennerInquiryRow[];
  tournament: MgmtTournament | null;
  posts: MgmtPost[];
  newsletter: NewsletterStats | null;
  community: { goenner: number; sponsor: number; partner: number };
}) {
  const next = events[0] ?? null;
  const later = events.slice(1, 7);
  const fresh = inquiries.filter((i) => !i.seen_at).length;
  const tDays = tournament ? daysUntil(tournament.event_date) : null;
  const tPct = tournament && tournament.invited > 0 ? Math.round((tournament.responded / tournament.invited) * 100) : 0;
  const maxDays = Math.max(30, ...later.map((e) => e.days));

  const shortcuts = [
    { href: "/admin/kalender", label: "Termin erfassen", icon: <IconCalendar size={18} /> },
    { href: "/admin/posts/story", label: "Post erstellen", icon: <IconFile size={18} /> },
    { href: "/admin/newsletter", label: "Newsletter-Kontakt", icon: <IconMail size={18} /> },
    { href: "/admin/turnier", label: "Gönnerturnier", icon: <IconFlag size={18} /> },
    { href: "/admin/goenner/inbox", label: "Anfragen", icon: <IconInbox size={18} /> },
    { href: "/admin/finanzen/kontakte", label: "Gönner und Sponsoren", icon: <IconUsers size={18} /> },
  ];

  return (
    <div className="ap-page mgm-page ap-stagger">
      <AdminPageHeader
        eyebrow="Management"
        title={`${greeting()}, Mauro`}
        description="Termine, Gönnerturnier, Anfragen, Newsletter und Posts. Alles mit Geld findest du unter Finanzen."
        actions={
          <Link href="/admin/kalender" className="ap-btn ap-btn--primary">
            <IconPlus size={16} /> Termin
          </Link>
        }
      />

      {/* Nächster Termin + Zeitstrahl */}
      <section className="ap-card mgm-hero">
        {next ? (
          <div className="mgm-next">
            <p className="mgm-label">Nächster Termin</p>
            <div className="mgm-next-row">
              <div className="mgm-count">
                <span>{next.days === 0 ? "heute" : next.days}</span>
                {next.days === 0 ? null : <small>{next.days === 1 ? "Tag" : "Tage"}</small>}
              </div>
              <div>
                <h2 className="mgm-next-name">{next.name}</h2>
                <p className="mgm-next-meta">{range(next)}{next.location ? ` · ${next.location}` : ""}{next.country ? `, ${next.country}` : ""}</p>
                <Link href="/admin/kalender" className="fin-link">Kalender öffnen <IconArrowRight size={14} /></Link>
              </div>
            </div>
          </div>
        ) : (
          <div className="mgm-next"><p className="mgm-label">Nächster Termin</p><p className="ap-hint">Keine Termine erfasst.</p></div>
        )}
        <ol className="mgm-line" aria-label="Weitere Termine">
          {later.map((e) => (
            <li key={e.id} style={{ "--p": `${Math.min(100, (e.days / maxDays) * 100)}%` } as React.CSSProperties}>
              <span className="mgm-line-bar"><i /></span>
              <span className="mgm-line-name">{e.name}</span>
              <span className="mgm-line-meta">{range(e)} · in {e.days} T.</span>
            </li>
          ))}
        </ol>
      </section>

      <div className="mgm-grid">
        {/* Anfragen */}
        <section className="ap-card mgm-card">
          <header className="fin-card-head">
            <h2 className="ap-card-title">Anfragen {fresh ? <span className="ap-pill ap-pill--red">{fresh} neu</span> : null}</h2>
            <Link href="/admin/goenner/inbox" className="fin-link">Alle <IconArrowRight size={14} /></Link>
          </header>
          {inquiries.length === 0 ? (
            <p className="ap-hint">Keine offenen Anfragen.</p>
          ) : (
            <ul className="fin-list">
              {inquiries.slice(0, 6).map((i) => (
                <li key={i.id}>
                  <Link href="/admin/goenner/inbox">{!i.seen_at ? <i className="mgm-dot" aria-label="neu" /> : null}{i.name}</Link>
                  <span className="fin-list-sub">{tierTitle(i.membership_id)} · {dateCh(i.created_at)}</span>
                  <b className="mgm-muted">{i.payment_method === "twint" ? "TWINT" : i.payment_method === "rechnung" ? "Rechnung" : ""}</b>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Gönnerturnier */}
        <section className="ap-card mgm-card">
          <header className="fin-card-head">
            <h2 className="ap-card-title">Gönnerturnier</h2>
            <Link href="/admin/turnier" className="fin-link">Verwalten <IconArrowRight size={14} /></Link>
          </header>
          {tournament ? (
            <>
              <p className="mgm-t-title">{tournament.title}</p>
              <p className="ap-hint">{dateCh(tournament.event_date)}{tDays != null && tDays >= 0 ? ` · in ${tDays} Tagen` : ""}</p>
              <div className="mgm-t-meter">
                <div className="fin-meter fin-meter--sm"><span className="fin-meter-fill" style={{ width: `${tPct}%` }} /></div>
                <span>{tournament.responded} von {tournament.invited} haben geantwortet</span>
              </div>
              <dl className="mgm-t-stats">
                <div><dt>Clinic</dt><dd>{tournament.clinic}</dd></div>
                <div><dt>Runde</dt><dd>{tournament.round}</dd></div>
                <div><dt>Dinner</dt><dd>{tournament.dinner}</dd></div>
              </dl>
            </>
          ) : (
            <p className="ap-hint">Noch kein Gönnerturnier angelegt.</p>
          )}
        </section>

        {/* Newsletter */}
        <section className="ap-card mgm-card mgm-card--ink">
          <header className="fin-card-head">
            <h2 className="ap-card-title">Newsletter</h2>
            <Link href="/admin/newsletter" className="fin-link">Kontakte <IconArrowRight size={14} /></Link>
          </header>
          <p className="mgm-big">{newsletter ? newsletter.subscribers.toLocaleString("de-CH").replace(/['’]/g, "’") : "—"}</p>
          <p className="mgm-sub">aktive Abonnenten{newsletter?.source === "supabase" ? " (Website-Liste)" : ""}</p>
          <dl className="mgm-t-stats">
            <div><dt>Öffnungen</dt><dd>{newsletter?.openRate != null ? `${newsletter.openRate.toFixed(1)} %` : "—"}</dd></div>
            <div><dt>Klicks</dt><dd>{newsletter?.clickRate != null ? `${newsletter.clickRate.toFixed(1)} %` : "—"}</dd></div>
            <div><dt>Versendet</dt><dd>{newsletter?.sent != null ? newsletter.sent.toLocaleString("de-CH").replace(/['’]/g, "’") : "—"}</dd></div>
          </dl>
        </section>

        {/* Posts */}
        <section className="ap-card mgm-card">
          <header className="fin-card-head">
            <h2 className="ap-card-title">Blog</h2>
            <Link href="/admin/posts/story" className="fin-link"><IconPlus size={14} /> Post erstellen</Link>
          </header>
          {posts.length === 0 ? (
            <p className="ap-hint">Noch keine Posts.</p>
          ) : (
            <ul className="fin-list">
              {posts.map((p) => (
                <li key={p.id}>
                  <a href={`/blog/${p.slug}`} target="_blank" rel="noopener noreferrer">{p.title}</a>
                  <span className="fin-list-sub">{dateCh(p.created_at)}</span>
                  <b><span className={`ap-pill ap-pill--${p.published ? "ok" : "muted"}`}>{p.published ? "online" : "Entwurf"}</span></b>
                </li>
              ))}
            </ul>
          )}
          <a href="/blog" target="_blank" rel="noopener noreferrer" className="fin-link">Blog auf der Website <IconArrowRight size={14} /></a>
        </section>

        {/* Community */}
        <section className="ap-card mgm-card mgm-card--community">
          <header className="fin-card-head">
            <h2 className="ap-card-title">Community</h2>
          </header>
          <ul className="mgm-community">
            <li><b>{community.goenner}</b><span>Gönner</span></li>
            <li><b>{community.sponsor}</b><span>Sponsoren</span></li>
            <li><b>{community.partner}</b><span>Partner</span></li>
          </ul>
          <p className="ap-hint mgm-community-hint">Beiträge und Zahlungsstand pro Kontakt: <Link href="/admin/finanzen/kontakte" className="fin-link">Finanzen → Gönner und Sponsoren</Link></p>
        </section>

        {/* Kurzbefehle */}
        <section className="ap-card mgm-card mgm-card--shortcuts">
          <h2 className="ap-card-title">Kurzbefehle</h2>
          <ul className="mgm-shortcuts">
            {shortcuts.map((s) => (
              <li key={s.href}>
                <Link href={s.href}>
                  <span aria-hidden="true">{s.icon}</span>
                  {s.label}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
