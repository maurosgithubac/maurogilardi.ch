/**
 * Ländername (wie im Admin eingetippt, deutsch oder englisch) → ISO-Code für die Flagge.
 * Unbekannte Namen ergeben null: dann erscheint keine Flagge, sonst ändert sich nichts.
 * Ein zweistelliger Code im Feld «Land» (z. B. «ZA») funktioniert ebenfalls.
 */

const NAMES: Record<string, string> = {
  schweiz: "CH", switzerland: "CH", suisse: "CH",
  deutschland: "DE", germany: "DE",
  osterreich: "AT", austria: "AT",
  frankreich: "FR", france: "FR",
  italien: "IT", italy: "IT",
  spanien: "ES", spain: "ES",
  portugal: "PT",
  niederlande: "NL", holland: "NL", netherlands: "NL",
  belgien: "BE", belgium: "BE",
  luxemburg: "LU", luxembourg: "LU",
  england: "GB", schottland: "GB", scotland: "GB", wales: "GB", nordirland: "GB", "northern ireland": "GB",
  grossbritannien: "GB", "vereinigtes konigreich": "GB", "united kingdom": "GB", uk: "GB",
  irland: "IE", ireland: "IE",
  danemark: "DK", denmark: "DK",
  schweden: "SE", sweden: "SE",
  norwegen: "NO", norway: "NO",
  finnland: "FI", finland: "FI",
  island: "IS", iceland: "IS",
  polen: "PL", poland: "PL",
  tschechien: "CZ", "czech republic": "CZ", czechia: "CZ",
  slowakei: "SK", slovakia: "SK",
  slowenien: "SI", slovenia: "SI",
  kroatien: "HR", croatia: "HR",
  ungarn: "HU", hungary: "HU",
  rumanien: "RO", romania: "RO",
  bulgarien: "BG", bulgaria: "BG",
  griechenland: "GR", greece: "GR",
  zypern: "CY", cyprus: "CY",
  malta: "MT",
  estland: "EE", estonia: "EE",
  lettland: "LV", latvia: "LV",
  litauen: "LT", lithuania: "LT",
  turkei: "TR", turkey: "TR", turkiye: "TR",
  marokko: "MA", morocco: "MA",
  tunesien: "TN", tunisia: "TN",
  agypten: "EG", egypt: "EG",
  sudafrika: "ZA", "south africa": "ZA",
  kenia: "KE", kenya: "KE",
  mauritius: "MU",
  indien: "IN", india: "IN",
  vae: "AE", uae: "AE", "vereinigte arabische emirate": "AE", "united arab emirates": "AE", emirate: "AE",
  oman: "OM",
  katar: "QA", qatar: "QA",
  bahrain: "BH",
  "saudi-arabien": "SA", "saudi arabien": "SA", "saudi arabia": "SA",
  kasachstan: "KZ", kazakhstan: "KZ",
  china: "CN",
  japan: "JP",
  "sudkorea": "KR", korea: "KR", "south korea": "KR",
  thailand: "TH",
  singapur: "SG", singapore: "SG",
  australien: "AU", australia: "AU",
  neuseeland: "NZ", "new zealand": "NZ",
  usa: "US", "vereinigte staaten": "US", "united states": "US",
  kanada: "CA", canada: "CA",
  mexiko: "MX", mexico: "MX",
  brasilien: "BR", brazil: "BR",
  argentinien: "AR", argentina: "AR",
  chile: "CL",
};

function normalize(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ß/g, "ss")
    .replace(/\s+/g, " ");
}

export function countryCode(country: string | null | undefined): string | null {
  if (!country) return null;
  const raw = country.trim();
  if (/^[A-Za-z]{2}$/.test(raw)) return raw.toUpperCase();
  return NAMES[normalize(raw)] ?? null;
}

export const HOME_COUNTRY_CODE = "CH";
