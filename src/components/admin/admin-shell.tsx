"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { MgLogo } from "@/components/brand/mg-logo";
import { AdminLogoutButton } from "@/components/admin-logout-button";
import {
  IconAccount,
  IconCalendar,
  IconCheck,
  IconClock,
  IconClose,
  IconCopy,
  IconDownload,
  IconExternal,
  IconFile,
  IconMail,
  IconFlag,
  IconInbox,
  IconOverview,
  IconTrophy,
  IconPlus,
  IconUsers,
} from "@/components/admin/admin-icons";
import type { InboxCounts } from "@/lib/admin-inbox";
import type { UpcomingEvent } from "@/lib/kalender-upcoming";

type NavItem = {
  href: string;
  label: string;
  /** Kurzer Name fürs Handy-Dock (lange Namen überlappen dort sonst) */
  short?: string;
  icon: React.ReactNode;
  match: (path: string) => boolean;
  /** Rot = neu/ungelesen, grau = offen */
  badge?: { count: number; tone: "new" | "open" };
};

type Props = {
  children: React.ReactNode;
  /** Zähler für das Eingänge-Badge (vom Server; wird danach regelmässig aktualisiert) */
  inbox?: InboxCounts;
  /** Nächstes Turnier für die rote Karte in der Seitenleiste */
  next?: UpcomingEvent | null;
  /** Aktiven Pfad überschreiben (z. B. für Vorschauen); Standard: usePathname() */
  currentPath?: string;
};

const INBOX_POLL_MS = 60_000;

/** Zwei getrennte Oberflächen: Management (Termine, Turnier, Anfragen, Newsletter, Posts) und Finanzen (alles mit Geld). Gleiche Daten, eigene Navigation. */
export type AdminMode = "betrieb" | "finanzen";

const FIN_PREFIXES = ["/admin/finanzen", "/admin/rechnungen", "/admin/budget", "/admin/ausgaben", "/admin/preisgelder"];

export function modeOf(path: string): AdminMode {
  // Gönner-Konto (Zahlungen, Beiträge) gehört zu Finanzen, die Anfragen-Inbox zum Management
  if (path.startsWith("/admin/goenner/") && !path.startsWith("/admin/goenner/inbox")) return "finanzen";
  return FIN_PREFIXES.some((p) => path.startsWith(p)) ? "finanzen" : "betrieb";
}

const LAST_PATH_KEY = "ap-last-path-";

/** Diese Bereiche liegen im Handy-Dock. Alles andere steckt unter „Mehr“. */
const DOCK_HREFS: Record<AdminMode, string[]> = {
  betrieb: ["/admin", "/admin/kalender", "/admin/goenner/inbox", "/admin/newsletter"],
  finanzen: ["/admin/finanzen", "/admin/finanzen/kontakte", "/admin/finanzen/rechnungsverlauf", "/admin/budget"],
};

/** Schalter Betrieb / Finanzen. Merkt sich pro Oberfläche die zuletzt offene Seite. */
function ModeSwitch({ mode, path, compact = false }: { mode: AdminMode; path: string; compact?: boolean }) {
  const router = useRouter();

  useEffect(() => {
    try {
      localStorage.setItem(LAST_PATH_KEY + mode, path);
    } catch {
      // Speicher gesperrt: Standardseiten nutzen
    }
  }, [mode, path]);

  /** Beim Wechsel zur zuletzt offenen Seite der anderen Oberfläche springen */
  function go(target: AdminMode, e: React.MouseEvent<HTMLAnchorElement>) {
    if (target === mode || e.metaKey || e.ctrlKey || e.shiftKey) return;
    try {
      const last = localStorage.getItem(LAST_PATH_KEY + target);
      if (last && modeOf(last) === target) {
        e.preventDefault();
        router.push(last);
      }
    } catch {
      // Standardlink nutzen
    }
  }

  return (
    <div className={`ap-mode${compact ? " ap-mode--compact" : ""}`} data-mode={mode} role="group" aria-label="Oberfläche wählen">
      <span className="ap-mode-knob" aria-hidden="true" />
      <Link href="/admin" onClick={(e) => go("betrieb", e)} className="ap-mode-btn" aria-current={mode === "betrieb" ? "true" : undefined}>
        Management
      </Link>
      <Link href="/admin/finanzen" onClick={(e) => go("finanzen", e)} className="ap-mode-btn" aria-current={mode === "finanzen" ? "true" : undefined}>
        Finanzen
      </Link>
    </div>
  );
}

const MONTHS_SHORT = ["Jan", "Feb", "Mär", "Apr", "Mai", "Jun", "Jul", "Aug", "Sep", "Okt", "Nov", "Dez"];

function shortDate(iso: string) {
  const [, m, d] = iso.split("-");
  return `${Number(d)} ${MONTHS_SHORT[Number(m) - 1] ?? ""}`;
}

function useInboxCounts(initial: InboxCounts | undefined) {
  const [counts, setCounts] = useState(initial);

  useEffect(() => {
    setCounts(initial);
  }, [initial]);

  useEffect(() => {
    if (!initial) return;
    let cancelled = false;
    async function refresh() {
      if (document.visibilityState !== "visible") return;
      try {
        const res = await fetch("/api/admin/goenner-inquiries/seen", { cache: "no-store" });
        if (!res.ok) return;
        const next = (await res.json()) as InboxCounts;
        if (!cancelled) setCounts(next);
      } catch {
        // Offline o. ä.: alten Stand behalten
      }
    }
    const timer = window.setInterval(refresh, INBOX_POLL_MS);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [initial]);

  return counts;
}

export function AdminShell({ children, inbox, next, currentPath }: Props) {
  const routerPath = usePathname();
  const path = currentPath ?? routerPath ?? "";
  const mode = modeOf(path);
  const [moreOpen, setMoreOpen] = useState(false);
  const counts = useInboxCounts(inbox);

  useEffect(() => {
    if (!moreOpen) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setMoreOpen(false);
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [moreOpen]);

  const inboxBadge: NavItem["badge"] = counts?.unseen
    ? { count: counts.unseen, tone: "new" }
    : counts?.open
      ? { count: counts.open, tone: "open" }
      : undefined;

  const items: NavItem[] = [
    {
      href: "/admin",
      label: "Dashboard",
      icon: <IconOverview />,
      match: (p) => p === "/admin",
    },
    { href: "/admin/newsletter", label: "Newsletter", icon: <IconMail />, match: (p) => p.startsWith("/admin/newsletter") },
    { href: "/admin/posts/story", label: "Post-Creator", icon: <IconCopy />, match: (p) => p.startsWith("/admin/posts/story") },
    {
      href: "/admin/finanzen/kontakte",
      label: "Gönner und Sponsoren",
      short: "Kontakte",
      icon: <IconUsers />,
      match: (p) => p.startsWith("/admin/finanzen/kontakte") || (p.startsWith("/admin/goenner/") && !p.startsWith("/admin/goenner/inbox")),
    },
    { href: "/admin/finanzen/rechnungsverlauf", label: "Rechnungsverlauf", short: "Verlauf", icon: <IconClock />, match: (p) => p.startsWith("/admin/finanzen/rechnungsverlauf") },
    {
      href: "/admin/goenner/inbox",
      label: "Anfragen",
      icon: <IconInbox />,
      match: (p) => p.startsWith("/admin/goenner/inbox"),
      badge: inboxBadge,
    },
    { href: "/admin/preisgelder", label: "Preisgelder", icon: <IconTrophy />, match: (p) => p.startsWith("/admin/preisgelder") },
    { href: "/admin/turnier", label: "Gönnerturnier", icon: <IconFlag />, match: (p) => p.startsWith("/admin/turnier") },
    { href: "/admin/kalender", label: "Termine", icon: <IconCalendar />, match: (p) => p.startsWith("/admin/kalender") },
    { href: "/admin/rechnungen", label: "Rechnung erstellen", icon: <IconCopy />, match: (p) => p.startsWith("/admin/rechnungen") },
    { href: "/admin/budget", label: "Budget", icon: <IconFlag />, match: (p) => p.startsWith("/admin/budget") },
    { href: "/admin/ausgaben", label: "Ausgaben", icon: <IconCheck />, match: (p) => p.startsWith("/admin/ausgaben") },
    { href: "/admin/finanzen", label: "Cockpit", icon: <IconOverview />, match: (p) => p === "/admin/finanzen" },
    { href: "/admin/finanzen/matrix", label: "Zahlungen pro Kontakt", icon: <IconUsers />, match: (p) => p.startsWith("/admin/finanzen/matrix") },
    { href: "/admin/finanzen/zahlungen", label: "Zahlungen", icon: <IconCheck />, match: (p) => p.startsWith("/admin/finanzen/zahlungen") },
    { href: "/admin/finanzen/export", label: "Jahresexport", short: "Export", icon: <IconDownload />, match: (p) => p.startsWith("/admin/finanzen/export") },
  ];

  const accountItems: NavItem[] = [
    { href: "/admin/settings", label: "Konto", icon: <IconAccount />, match: (p) => p.startsWith("/admin/settings") },
  ];

  /** Bereiche der Seitenleiste je Oberfläche: jeder Bereich bündelt seine Unterkapitel. */
  const groups: { label: string; hrefs: string[] }[] =
    mode === "finanzen"
      ? [
          { label: "Übersicht", hrefs: ["/admin/finanzen", "/admin/finanzen/export"] },
          { label: "Kontakte und Beiträge", hrefs: ["/admin/finanzen/kontakte", "/admin/finanzen/matrix", "/admin/finanzen/zahlungen"] },
          { label: "Rechnungen", hrefs: ["/admin/rechnungen", "/admin/finanzen/rechnungsverlauf"] },
          { label: "Saison", hrefs: ["/admin/budget", "/admin/ausgaben", "/admin/preisgelder"] },
        ]
      : [
          { label: "Übersicht", hrefs: ["/admin"] },
          { label: "Saison", hrefs: ["/admin/kalender", "/admin/turnier"] },
          { label: "Kommunikation", hrefs: ["/admin/goenner/inbox", "/admin/newsletter", "/admin/posts/story"] },
        ];

  /** Die wichtigsten Aktionen, immer in Reichweite. */
  const quick: { href: string; label: string; icon: React.ReactNode; primary?: boolean }[] =
    mode === "finanzen"
      ? [
          { href: "/admin/rechnungen", label: "Rechnung", icon: <IconCopy size={16} />, primary: true },
          { href: "/admin/budget", label: "Ausgabe", icon: <IconPlus size={16} />, primary: true },
          { href: "/admin/finanzen/rechnungsverlauf", label: "Verlauf", icon: <IconClock size={16} /> },
          { href: "/admin/preisgelder", label: "Preisgeld", icon: <IconTrophy size={16} /> },
          { href: "/admin/finanzen/kontakte", label: "Zahlung", icon: <IconUsers size={16} /> },
          { href: "/admin/finanzen/export", label: "Export", icon: <IconDownload size={16} /> },
        ]
      : [
          { href: "/admin/kalender", label: "Termin", icon: <IconCalendar size={16} />, primary: true },
          { href: "/admin/posts/story", label: "Post", icon: <IconFile size={16} />, primary: true },
          { href: "/admin/goenner/inbox", label: "Anfragen", icon: <IconInbox size={16} /> },
          { href: "/admin/newsletter", label: "Newsletter", icon: <IconMail size={16} /> },
          { href: "/admin/turnier", label: "Turnier", icon: <IconFlag size={16} /> },
          { href: "/admin/finanzen/kontakte", label: "Gönner", icon: <IconUsers size={16} /> },
        ];

  const dockHrefs = DOCK_HREFS[mode];
  const dockItems = dockHrefs.map((h) => items.find((i) => i.href === h)).filter((i): i is NavItem => Boolean(i));
  const inMode = new Set(groups.flatMap((g) => g.hrefs));
  const moreItems = [...items.filter((i) => inMode.has(i.href) && !dockHrefs.includes(i.href)), ...accountItems];
  const moreActive = moreItems.some((i) => i.match(path));

  function renderItem(item: NavItem) {
    const active = item.match(path);
    return (
      <li key={item.href}>
        <Link href={item.href} className={`ap-nav-item${active ? " is-active" : ""}`} aria-current={active ? "page" : undefined}>
          <span className="ap-nav-icon">{item.icon}</span>
          <span className="ap-nav-label">{item.label}</span>
          {item.badge ? (
            <span
              className={`ap-nav-badge${item.badge.tone === "open" ? " ap-nav-badge--open" : ""}`}
              aria-label={item.badge.tone === "new" ? `${item.badge.count} neu` : `${item.badge.count} offen`}
              title={item.badge.tone === "new" ? "Neue, noch nicht geöffnete Anfragen" : "Offene Anfragen"}
            >
              {item.badge.count}
            </span>
          ) : null}
        </Link>
      </li>
    );
  }

  return (
    <div className={`ap-shell ap-shell--${mode}`}>
      <a href="#ap-main" className="ap-skip">
        Zum Inhalt springen
      </a>

      {/* Seitenleiste (Desktop): gestapelte Karten */}
      <aside id="ap-sidebar" className="ap-sidebar" aria-label="Admin Navigation">
        <Link href="/admin" className="ap-side-profile">
          <span className="ap-side-avatar">
            <MgLogo withName={false} className="ap-brand-mark" title="MG" />
          </span>
          <span className="ap-side-hello">
            Willkommen zurück,
            <strong>Mauro!</strong>
          </span>
        </Link>

        <div className="ap-side-card ap-side-modecard">
          <ModeSwitch mode={mode} path={path} />
          <p className="ap-side-modehint">{mode === "finanzen" ? "Beiträge, Rechnungen, Zahlungen, Budget" : "Termine, Turnier, Anfragen, Newsletter, Posts"}</p>
        </div>

        <nav className="ap-side-card ap-nav" aria-label="Bereiche">
          {groups.map((g) => (
            <div key={g.label} className="ap-nav-group">
              <p className="ap-nav-heading">{g.label}</p>
              <ul>{g.hrefs.map((h) => items.find((i) => i.href === h)).filter((i): i is NavItem => Boolean(i)).map(renderItem)}</ul>
            </div>
          ))}
        </nav>

        <section className="ap-side-card ap-side-quick" aria-label="Kurzbefehle">
          <p className="ap-side-quick-title">Kurzbefehle</p>
          <ul className="ap-side-quick-grid">
            {quick.map((q) => (
              <li key={q.href}>
                <Link href={q.href} className={`ap-side-quick-btn${q.primary ? " is-primary" : ""}`}>
                  <span className="ap-side-quick-icon" aria-hidden="true">
                    {q.icon}
                  </span>
                  <span>{q.label}</span>
                </Link>
              </li>
            ))}
          </ul>
          {next ? (
            <Link href="/admin/kalender" className="ap-side-quick-next">
              <span className="ap-side-quick-next-label">Nächstes Turnier</span>
              <strong>{next.name}</strong>
              <span>
                {shortDate(next.start_date)} · {next.days === 0 ? "läuft jetzt" : `in ${next.days} Tagen`}
              </span>
            </Link>
          ) : null}
        </section>

        <div className="ap-side-foot">
          <Link href="/admin/settings" className={`ap-nav-item ap-nav-item--quiet${path.startsWith("/admin/settings") ? " is-active" : ""}`}>
            <span className="ap-nav-icon">
              <IconAccount />
            </span>
            <span className="ap-nav-label">Konto</span>
          </Link>
          <a href="/" target="_blank" rel="noopener noreferrer" className="ap-nav-item ap-nav-item--quiet">
            <span className="ap-nav-icon">
              <IconExternal />
            </span>
            <span className="ap-nav-label">Zur Website</span>
            <span className="sr-only">(öffnet in neuem Tab)</span>
          </a>
          <AdminLogoutButton />
        </div>
      </aside>

      {/* Kopfzeile (Handy) */}
      <header className="ap-mobilebar">
        <Link href="/admin" className="ap-mobilebar-brand" aria-label="Admin Übersicht">
          <MgLogo withName={false} className="ap-brand-mark" />
        </Link>
        <ModeSwitch mode={mode} path={path} compact />
        <a href="/" target="_blank" rel="noopener noreferrer" className="ap-mobilebar-ext" aria-label="Zur Website (öffnet in neuem Tab)">
          <IconExternal size={18} />
        </a>
      </header>

      <main id="ap-main" className="ap-main" tabIndex={-1}>
        <div className="ap-content">{children}</div>
      </main>

      {/* Dock (Handy): schwebende Pille unten */}
      <nav className="ap-dock" aria-label="Schnellnavigation">
        <ul>
          {dockItems.map((item) => {
            const active = item.match(path);
            return (
              <li key={item.href}>
                <Link href={item.href} className={`ap-dock-item${active ? " is-active" : ""}`} aria-current={active ? "page" : undefined}>
                  <span className="ap-dock-icon">
                    {item.icon}
                    {item.badge ? (
                      <span
                        className={`ap-dock-badge${item.badge.tone === "open" ? " ap-dock-badge--open" : ""}`}
                        aria-label={item.badge.tone === "new" ? `${item.badge.count} neu` : `${item.badge.count} offen`}
                      >
                        {item.badge.count}
                      </span>
                    ) : null}
                  </span>
                  <span className="ap-dock-label">{item.short ?? item.label}</span>
                </Link>
              </li>
            );
          })}
          <li>
            <button type="button" className={`ap-dock-item${moreActive && !moreOpen ? " is-active" : ""}`} aria-expanded={moreOpen} onClick={() => setMoreOpen(true)}>
              <span className="ap-dock-icon">
                <span className="ap-dock-dots" aria-hidden="true">
                  •••
                </span>
              </span>
              <span className="ap-dock-label">Mehr</span>
            </button>
          </li>
        </ul>
      </nav>

      {/* Mehr-Blatt (Handy) */}
      {moreOpen ? (
        <div className="ap-sheet-wrap" onClick={() => setMoreOpen(false)}>
          <div className="ap-sheet" role="dialog" aria-modal="true" aria-label="Weitere Bereiche" onClick={(e) => e.stopPropagation()}>
            <div className="ap-sheet-head">
              <span className="ap-sheet-title">Weitere Bereiche</span>
              <button type="button" className="ap-sheet-close" aria-label="Schliessen" onClick={() => setMoreOpen(false)}>
                <IconClose size={18} />
              </button>
            </div>
            <ul className="ap-sheet-list">
              {moreItems.map((item) => {
                const active = item.match(path);
                return (
                  <li key={item.href}>
                    <Link href={item.href} className={`ap-sheet-link${active ? " is-active" : ""}`} onClick={() => setMoreOpen(false)} aria-current={active ? "page" : undefined}>
                      <span className="ap-nav-icon">{item.icon}</span>
                      <span>{item.label}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
            <div className="ap-sheet-foot">
              <AdminLogoutButton />
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
