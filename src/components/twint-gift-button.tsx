"use client";

import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useCallback, useId, useRef, useState, type FormEvent, type MouseEvent } from "react";
import { MG_EASE } from "@/components/motion/motion-provider";
import { Portal } from "@/components/portal";
import { trackEvent } from "@/components/analytics-events";
import { TWINT_PAYLINK_URL } from "@/lib/twint";
import { useFocusTrap, useOverlayLock } from "@/lib/ui/use-overlay";

type Step = "form" | "anonymous" | "sending" | "sent" | "failed";

const DONE_TEXT: Record<Exclude<Step, "form">, string> = {
  anonymous: "Danke für deine Unterstützung! Gib den Betrag im TWINT-Tab ein.",
  sending: "Danke für deine Unterstützung! Gib den Betrag im TWINT-Tab ein.",
  sent: "Danke für deine Unterstützung! Deine Angaben sind bei mir. Gib den Betrag im TWINT-Tab ein.",
  failed: "Deine Angaben konnten nicht gesendet werden. Bezahlen kannst du trotzdem im TWINT-Tab.",
};

/** Freier TWINT-Beitrag: fragt zuerst freiwillig nach Name und E-Mail, weil RaiseNow keine Kontaktdaten liefert. */
export function TwintGiftButton({ trackLabel }: { trackLabel?: string }) {
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<Step>("form");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const close = useCallback(() => setOpen(false), []);

  useOverlayLock(open);
  useFocusTrap(dialogRef, open, close);

  function onOpen(event: MouseEvent<HTMLAnchorElement>) {
    // Neuer Tab per Taste oder ohne JavaScript: Link führt direkt zu TWINT
    if (event.metaKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    setStep("form");
    setName("");
    setEmail("");
    setOpen(true);
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    // Sofort öffnen (vor dem Senden), sonst blockiert der Browser den neuen Tab
    window.open(TWINT_PAYLINK_URL, "_blank", "noopener,noreferrer");
    trackEvent("twint_click", { path: window.location.pathname, ...(trackLabel ? { label: trackLabel } : {}) });
    if (!name.trim() && !email.trim()) {
      setStep("anonymous");
      return;
    }
    setStep("sending");
    try {
      const response = await fetch("/api/twint-beitrag", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email }),
        keepalive: true,
      });
      setStep(response.ok ? "sent" : "failed");
    } catch {
      setStep("failed");
    }
  }

  return (
    <>
      <a
        href={TWINT_PAYLINK_URL}
        className="mg-btn mg-btn--dark"
        target="_blank"
        rel="noopener noreferrer"
        aria-haspopup="dialog"
        onClick={onOpen}
      >
        Mit TWINT unterstützen
      </a>
      <Portal>
        <AnimatePresence>
          {open ? (
            <motion.div
              key="twint-gift"
              className="mg-modal"
              role="presentation"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25 }}
            >
              <button type="button" className="mg-modal__backdrop" aria-label="Schliessen" tabIndex={-1} onClick={close} />
              <motion.div
                ref={dialogRef}
                className="mg-modal__dialog mg-page"
                role="dialog"
                aria-modal="true"
                aria-labelledby={titleId}
                tabIndex={-1}
                initial={{ opacity: 0, y: 40, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 24, scale: 0.98 }}
                transition={{ duration: 0.5, ease: MG_EASE }}
              >
                <header className="mg-modal__head">
                  <h2 id={titleId} className="mg-h3">
                    {step === "form" ? "Magst du mir sagen, wer du bist?" : "Weiter zu TWINT"}
                  </h2>
                  <button type="button" className="mg-modal__close" onClick={close} aria-label="Schliessen">
                    <svg viewBox="0 0 16 16" aria-hidden="true">
                      <path d="M3 3l10 10M13 3L3 13" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                    </svg>
                  </button>
                </header>
                {step === "form" ? (
                  <form className="mg-modal__body" onSubmit={onSubmit}>
                    <p className="mg-body">
                      TWINT zeigt mir nicht, von wem ein Beitrag kommt. Mit Name und E-Mail kann ich mich bei dir bedanken.
                    </p>
                    <label className="mg-field">
                      <span>
                        Name <span className="mg-optional">freiwillig</span>
                      </span>
                      <input type="text" autoComplete="name" maxLength={200} value={name} onChange={(e) => setName(e.target.value)} />
                    </label>
                    <label className="mg-field">
                      <span>
                        E-Mail <span className="mg-optional">freiwillig</span>
                      </span>
                      <input type="email" autoComplete="email" maxLength={254} value={email} onChange={(e) => setEmail(e.target.value)} />
                    </label>
                    <button type="submit" className="mg-btn mg-btn--primary mg-btn--lg">
                      Weiter zu TWINT
                    </button>
                    <p className="mg-modal__hint">
                      Lieber anonym? Lass die Felder einfach leer. Mehr in der <Link href="/datenschutz">Datenschutzerklärung</Link>.
                    </p>
                  </form>
                ) : (
                  <div className="mg-modal__body">
                    <p className="mg-body" role="status">
                      {DONE_TEXT[step]}
                    </p>
                    <p className="mg-modal__hint">Falls kein Tab geöffnet wurde, starte TWINT hier.</p>
                    <a href={TWINT_PAYLINK_URL} className="mg-btn mg-btn--primary mg-btn--lg" target="_blank" rel="noopener noreferrer">
                      TWINT öffnen
                    </a>
                    <button type="button" className="mg-btn mg-btn--ghost" onClick={close}>
                      Schliessen
                    </button>
                  </div>
                )}
              </motion.div>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </Portal>
    </>
  );
}
