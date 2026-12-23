"use client";

import { useEffect, useRef } from "react";
import { FooterContactForm } from "@/components/footer-contact-form";

/** Kontaktformular im Footer, zugeklappt. Öffnet sich von selbst bei einem Link auf #kontakt. */
export function FooterContactToggle() {
  const ref = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    const open = () => {
      if (window.location.hash === "#kontakt" && ref.current) {
        ref.current.open = true;
        ref.current.scrollIntoView({ block: "start" });
      }
    };
    open();
    window.addEventListener("hashchange", open);
    return () => window.removeEventListener("hashchange", open);
  }, []);

  return (
    <details ref={ref} className="mg-footer__contact">
      <summary className="mg-btn mg-btn--glass">Nachricht schreiben</summary>
      <FooterContactForm />
    </details>
  );
}
