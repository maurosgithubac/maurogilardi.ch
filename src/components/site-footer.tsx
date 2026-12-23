import Link from "next/link";
import { siteContent } from "@/content/siteContent";
import { socialProfiles } from "@/content/socialProfiles";
import { MgLogo } from "@/components/brand/mg-logo";
import { FooterContactToggle } from "@/components/footer-contact-toggle";
import { SiteFooterLegalLinks } from "@/components/site-footer-legal-links";

type SiteFooterProps = {
  /** @deprecated Altbestand — der Footer ist immer dunkel */
  variant?: "default" | "on-dark";
  /** false = ohne Kontaktformular (z. B. Startseite, Admin) */
  showContactForm?: boolean;
};

export function SiteFooterCredit() {
  return (
    <p className="mg-footer__credit">
      Website umgesetzt von{" "}
      <a href="https://sibatusig.ch" target="_blank" rel="noopener noreferrer" className="mg-footer__credit-link">
        sibatusig.ch
      </a>
    </p>
  );
}

const COLUMNS: { title: string; links: { href: string; label: string; external?: boolean }[] }[] = [
  {
    title: "Entdecken",
    links: [
      { href: "/", label: "Home" },
      { href: "/blog", label: "Blog" },
      { href: "/erfolge", label: "Erfolge" },
      { href: "/ueber-mich", label: "Über mich" },
    ],
  },
  {
    title: "Unterstützen",
    links: [
      { href: "/sponsoring", label: "Gönner werden" },
      { href: "/sponsoring#modelle", label: "100er Club" },
      { href: "/partner", label: "Für Unternehmen" },
      { href: "/ueber-mich/sponsoren", label: "Meine Sponsoren" },
    ],
  },
  {
    title: "Mehr",
    links: [
      { href: "/ueber-mich/gallerie", label: "Galerie" },
      { href: "/ueber-mich/media", label: "Medien" },
      { href: "/ueber-mich/equipment", label: "Mein Bag" },
      { href: "/ueber-mich/faq", label: "FAQ" },
    ],
  },
  {
    title: "Folgen",
    links: [
      { href: socialProfiles.instagram.url, label: socialProfiles.instagram.label, external: true },
      { href: socialProfiles.linkedin.url, label: socialProfiles.linkedin.label, external: true },
      { href: "/#newsletter", label: "Newsletter" },
      { href: `mailto:${siteContent.contact.email}`, label: "E-Mail" },
    ],
  },
];

export function SiteFooter({ showContactForm = true }: SiteFooterProps) {
  const year = new Date().getFullYear();

  return (
    <footer className="mg-footer" data-theme="dark">
      <div className="mg-footer__main mg-container">
        <nav className="mg-footer__cols" aria-label="Fusszeile">
          {COLUMNS.map((col) => (
            <div key={col.title} className="mg-footer__col">
              <p className="mg-footer__col-title">{col.title}</p>
              <ul>
                {col.links.map((link) => (
                  <li key={link.label}>
                    {link.external ? (
                      <a href={link.href} target="_blank" rel="noopener noreferrer">
                        {link.label}
                      </a>
                    ) : (
                      <Link href={link.href}>{link.label}</Link>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
        {showContactForm ? <FooterContactToggle /> : null}
      </div>

      <div className="mg-footer__bottom mg-container">
        <Link href="/" className="mg-footer__home" aria-label="Zur Startseite">
          <MgLogo className="mg-footer__logo" withName={false} />
        </Link>
        <p>
          © {year} {siteContent.brand.name} · SwissPGA Golf Professional
        </p>
        <p className="mg-footer__legal">
          <SiteFooterLegalLinks />
        </p>
        <SiteFooterCredit />
      </div>
    </footer>
  );
}
