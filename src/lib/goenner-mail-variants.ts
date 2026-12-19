/**
 * Varianten für Rechnungs-Mails und PDF: Gönner (MG-Unterstützung), Partner und Sponsoren,
 * jeweils für neue und bestehende Mitglieder. Reine Texte, ohne Server-Abhängigkeiten.
 * Bei Sponsoren und Partnern kommt das Wort „Gönner“ nirgends vor.
 */

export type RechnungsArt = "goenner" | "sponsor" | "partner";
export type RechnungsStatus = "neu" | "bestand";

export type VariantTexts = {
  subject: string;
  /** Persönlicher Dank direkt nach «Hallo …» in der Mail */
  thanks: string;
  /** Ausblick nach dem Dank, z. B. «Ich freue mich, wenn du auch 2027 wieder an meiner Seite bist.» */
  outlook: string;
  itemTitle: string;
  /** Kurze, sachliche Einleitung im PDF. Der persönliche Dank steht nur in der Mail. */
  intro: string;
  showGoennerNotice: boolean;
};

/** Art aus Anmeldung oder Profil ableiten. */
export function artFor(membershipId: string, category?: string | null): RechnungsArt {
  if (membershipId === "sponsoring" || category === "sponsor") return "sponsor";
  if (membershipId === "partner" || category === "partner") return "partner";
  return "goenner";
}

export function variantTexts(params: {
  art: RechnungsArt;
  status: RechnungsStatus;
  season: number;
  first: string;
  tier: string;
}): VariantTexts {
  const { art, status, season, first, tier } = params;
  const neu = status === "neu";

  if (art === "goenner") {
    return {
      subject: `Danke für deine Unterstützung, ${first}`,
      thanks:
        "Ich danke dir vielmals für deine Unterstützung und dafür, dass du mich auf meinem Weg und in meiner Entwicklung begleitest. Ohne ein so unterstützendes Umfeld wäre es um einiges schwieriger, mich jedes Jahr weiterzuentwickeln. Hinter jedem Turnier stecken unzählige Stunden auf der Range, im Kraftraum und unterwegs, und zu wissen, dass Menschen wie du an mich glauben, trägt mich genau durch diese Tage. Dafür bin ich dir sehr dankbar.",
      outlook: neu
        ? `Ich freue mich sehr, dass du ab der Saison ${season} an meiner Seite bist.`
        : `Ich freue mich, wenn du auch ${season} wieder an meiner Seite bist.`,
      itemTitle: `MG-Unterstützung · ${tier}`,
      intro: `Rechnung für die Saison ${season}. Vielen Dank für deine Unterstützung.`,
      showGoennerNotice: true,
    };
  }

  if (art === "partner") {
    return {
      subject: `Zusammenarbeit ${season} · ${first}`,
      thanks:
        "Ich danke dir vielmals für deine Unterstützung und dafür, dass du mich auf meinem Weg und in meiner Entwicklung begleitest. Ohne Partner wie dich wäre es um einiges schwieriger, mich jedes Jahr weiterzuentwickeln und auf der Tour konkurrenzfähig zu bleiben. Viele kleine Fortschritte im Training und auf dem Platz sind nur möglich, weil ich mich auf ein starkes Umfeld verlassen kann. Dafür bin ich dir sehr dankbar.",
      outlook: neu
        ? `Ich freue mich sehr auf unsere Zusammenarbeit in der Saison ${season}.`
        : `Ich freue mich, wenn du auch ${season} wieder an meiner Seite bist.`,
      itemTitle: `MG-Unterstützung · Saison ${season}`,
      intro: `Rechnung für die Saison ${season}. Vielen Dank für die Zusammenarbeit.`,
      showGoennerNotice: false,
    };
  }

  // Sponsoring
  return {
    subject: `Zusammenarbeit ${season} · ${first}`,
    thanks:
      "Ich danke dir vielmals für deine Unterstützung und dafür, dass du mich auf meinem Weg und in meiner Entwicklung begleitest. Ohne Sponsoren wie dich wäre es um einiges schwieriger, mich jedes Jahr weiterzuentwickeln. Turnierreisen, Training und Betreuung in diesem Umfang sind nur möglich, weil du an mich glaubst, und das spüre ich bei jedem Abschlag. Dafür bin ich dir sehr dankbar.",
    outlook: neu
      ? `Ich freue mich sehr auf eine erfolgreiche gemeinsame Saison ${season}.`
      : `Ich freue mich, wenn du auch ${season} wieder als Sponsor an meiner Seite bist.`,
    itemTitle: `MG-Sponsoring · Saison ${season}`,
    intro: `Rechnung für die Saison ${season}. Vielen Dank für die Zusammenarbeit.`,
    showGoennerNotice: false,
  };
}
