/**
 * Koordinaten der Turnierorte (Breite, Länge) für /kalender.
 * Schlüssel = Turnier-ID aus hotelplanner2027.ts.
 *
 * precision:
 * - "club"   = Golfclub belegt
 * - "ort"    = Ortsmitte geschätzt, Club nicht exakt belegt
 */

export type VenueCoordinate = {
  lat: number;
  lon: number;
  country: string;
  place: string;
  precision: "club" | "ort";
};

/** Startpunkt aller Reisen (Wattwil, Heimat). */
export const HOME_BASE = { name: "Wattwil", lat: 47.2966, lon: 9.0867 } as const;

/** Luftlinie in km (Haversine, Erdradius 6371 km). */
export function distanceKm(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLon = (b.lon - a.lon) * rad;
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

export const pgtVenueCoordinates: Record<string, VenueCoordinate> = {
  "marrakesch-practice-camp-2027": { lat: 31.63, lon: -7.98, country: "Marokko", place: "Marrakesch", precision: "ort" },
  "sdc-open-2027": { lat: -25.42, lon: 30.12, country: "Südafrika", place: "Highland Gate, Dullstroom", precision: "ort" },
  "jonsson-workwear-durban-open-2027": { lat: -29.7, lon: 31.07, country: "Südafrika", place: "The Woods, Mount Edgecombe", precision: "ort" },
  "circa-cape-town-open-2027": { lat: -34.0, lon: 18.46, country: "Südafrika", place: "Royal Cape Golf Club, Kapstadt", precision: "ort" },
  "ntt-data-proam-standard-bank-2027": { lat: -33.96, lon: 22.45, country: "Südafrika", place: "Fancourt, George", precision: "ort" },
  "indorama-ventures-open-2027": { lat: 23.07, lon: 72.47, country: "Indien", place: "Kalhaar Blues and Greens, Ahmedabad", precision: "ort" },
  "dp-world-pgti-open-2027": { lat: 28.46, lon: 77.03, country: "Indien", place: "Classic Golf & Country Club, Gurugram", precision: "ort" },
  "abu-dhabi-challenge-2027": { lat: 24.22, lon: 55.77, country: "Vereinigte Arabische Emirate", place: "Al Ain Golf Club, Abu Dhabi", precision: "ort" },
  "egyptian-open-2027": { lat: 30.1, lon: 31.64, country: "Ägypten", place: "Madinaty Golf Club, Kairo", precision: "ort" },
  "challenge-de-catalunya-2027": { lat: 42.38, lon: 1.88, country: "Spanien", place: "Fontanals Golf Club, Cerdanya", precision: "ort" },
  "danish-golf-challenge-2027": { lat: 55.45, lon: 10.63, country: "Dänemark", place: "Great Northern, Kerteminde", precision: "ort" },
  "swiss-challenge-2027": { lat: 47.15, lon: 8.21, country: "Schweiz", place: "Golf Sempach, Hildisrieden", precision: "ort" },
  "raiffeisenbank-golf-challenge-2027": { lat: 49.29, lon: 16.53, country: "Tschechien", place: "Kaskáda Golf Resort, Brünn", precision: "ort" },
  "english-open-2027": { lat: 52.16, lon: -2.02, country: "England", place: "The Vale, Worcestershire", precision: "ort" },
  "blot-play9-2027": { lat: 48.59, lon: -2.55, country: "Frankreich", place: "Golf Bluegreen, Pléneuf-Val-André", precision: "ort" },
  "le-vaudreuil-golf-challenge-2027": { lat: 49.25, lon: 1.2, country: "Frankreich", place: "Golf PGA France du Vaudreuil", precision: "ort" },
  "german-challenge-2027": { lat: 51.26, lon: 6.92, country: "Deutschland", place: "Golf Club Hubbelrath, Düsseldorf", precision: "ort" },
  "irish-challenge-2027": { lat: 53.53, lon: -6.56, country: "Irland", place: "Killeen Castle, Co. Meath", precision: "ort" },
  "scottish-challenge-2027": { lat: 55.58, lon: -2.47, country: "Schottland", place: "SCHLOSS Roxburghe, Kelso", precision: "ort" },
  "estonian-challenge-2027": { lat: 59.45, lon: 25.08, country: "Estland", place: "Estonian Golf & Country Club, Tallinn", precision: "ort" },
  "finnish-challenge-2027": { lat: 61.11, lon: 26.03, country: "Finnland", place: "Cooke Course, Vierumäki", precision: "ort" },
  "dormy-open-2027": { lat: 58.86, lon: 14.99, country: "Schweden", place: "Askersunds Golfklubb, Åmmeberg", precision: "ort" },
  "rosa-challenge-tour-2027": { lat: 50.73, lon: 19.03, country: "Polen", place: "Rosa Golf Club, Konopiska", precision: "ort" },
  "lisboa-open-2027": { lat: 38.58, lon: -9.18, country: "Portugal", place: "PGA Aroeira, Lissabon", precision: "ort" },
  "hainan-open-2027": { lat: 18.21, lon: 109.5, country: "China", place: "Sanya Luhuitou GC, Sanya", precision: "ort" },
  "grand-final-2027": { lat: 39.57, lon: 2.65, country: "Spanien", place: "Mallorca (Golfplatz noch offen)", precision: "ort" },
};
