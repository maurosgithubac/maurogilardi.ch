/**
 * Kampagne "Saison 2027 möglich machen" (Seite /2027, Startseite, Instagram-Bio-Link).
 *
 * Der Fortschritt kommt live aus dem Admin-Portal (Summe der Jahresbeiträge aktiver
 * Gönner — ohne Sponsoren und Partner, siehe getCommittedAnnualChf). `showFunding: false` blendet ihn aus.
 */
export const seasonCampaign = {
  year: 2027,
  goalChf: 75000,
  showFunding: true,
};

/** Wofür das Saisonbudget gebraucht wird (Startseite «Werde Teil vom Team», Seite /2027) */
export const seasonCosts = [
  { title: "Turniere & Startgelder", text: "Eine volle Saison auf der HotelPlanner Tour, quer durch Europa." },
  { title: "Reisen & Unterkunft", text: "Flüge, Auto, Hotels, oft mehrere Wochen am Stück unterwegs." },
  { title: "Training & Coaching", text: "Technik, Athletik und Mental Coaching, damit ich bereit bin." },
];
