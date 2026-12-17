/**
 * Turniere der HotelPlanner Tour 2027 für /kalender.
 * Quelle: https://www.europeantour.com/hotelplanner-tour/schedule („Road to Mallorca“), Stand 17.12.2026.
 * Alle 30 Turniere der Saison 2027, von Südafrika (Januar) bis zum Grand Final auf Mallorca (Oktober).
 * „Ort noch offen“ = auf der Tour-Seite noch als TBC geführt.
 */
import type { PgtSeasonEvent } from "@/content/pgtSeasonEvents";
import { todayIso } from "@/lib/season-status";

export const HOTELPLANNER_2027_SEASON_LABEL = "Saison 2027 · HotelPlanner Tour";

/** Offizielle Website der HotelPlanner Tour. */
export const HOTELPLANNER_TOUR_URL = "https://www.europeantour.com/hotelplanner-tour/";

/** Turnier, das heute läuft (ohne Trainingscamps). Im Browser mit dem Datum des Besuchers aufrufen. */
export function liveHotelplannerEvent(now: Date): PgtSeasonEvent | null {
  const today = todayIso(now);
  return hotelplanner2027Events.find((ev) => ev.kind !== "camp" && ev.start <= today && today <= ev.end) ?? null;
}

const SCHEDULE_URL = "https://www.europeantour.com/hotelplanner-tour/schedule";

export const hotelplanner2027Events: PgtSeasonEvent[] = [
  {
    id: "marrakesch-practice-camp-2027",
    name: "Practice Camp Marrakesch",
    start: "2027-01-08",
    end: "2027-01-15",
    where: "Marrakesch, Marokko",
    kind: "camp",
  },
  {
    id: "sdc-open-2027",
    name: "SDC Open",
    start: "2027-01-21",
    end: "2027-01-24",
    where: "Highland Gate Golf & Trout Estate, Dullstroom, Südafrika",
    tourPageUrl: SCHEDULE_URL,
  },
  {
    id: "jonsson-workwear-durban-open-2027",
    name: "Jonsson Workwear Durban Open",
    start: "2027-01-28",
    end: "2027-01-31",
    where: "The Woods at Mount Edgecombe, Durban, Südafrika",
    tourPageUrl: SCHEDULE_URL,
  },
  {
    id: "circa-cape-town-open-2027",
    name: "CIRCA Cape Town Open",
    start: "2027-02-04",
    end: "2027-02-07",
    where: "Royal Cape Golf Club, Kapstadt, Südafrika",
    tourPageUrl: SCHEDULE_URL,
  },
  {
    id: "ntt-data-proam-standard-bank-2027",
    name: "NTT DATA Pro-Am in Partnership with Standard Bank",
    start: "2027-02-11",
    end: "2027-02-14",
    where: "Fancourt, George, Südafrika",
    tourPageUrl: SCHEDULE_URL,
  },
  {
    id: "indorama-ventures-open-2027",
    name: "Indorama Ventures Open Golf Championship",
    start: "2027-03-04",
    end: "2027-03-07",
    where: "Kalhaar Blues and Greens, Ahmedabad, Indien",
    tourPageUrl: SCHEDULE_URL,
  },
  {
    id: "dp-world-pgti-open-2027",
    name: "DP World PGTI Open",
    start: "2027-03-11",
    end: "2027-03-14",
    where: "Classic Golf & Country Club, Gurugram, Indien",
    tourPageUrl: SCHEDULE_URL,
  },
  {
    id: "abu-dhabi-challenge-2027",
    name: "Abu Dhabi Challenge",
    start: "2027-04-15",
    end: "2027-04-18",
    where: "Al Ain Equestrian, Shooting & Golf Club, Abu Dhabi, VAE",
    tourPageUrl: SCHEDULE_URL,
  },
  {
    id: "uae-challenge-2027",
    name: "UAE Challenge",
    start: "2027-04-22",
    end: "2027-04-25",
    where: "Ort noch offen, VAE",
    tourPageUrl: SCHEDULE_URL,
  },
  {
    id: "egyptian-open-2027",
    name: "Egyptian Open",
    start: "2027-04-29",
    end: "2027-05-02",
    where: "Madinaty Golf Club, Kairo, Ägypten",
    tourPageUrl: SCHEDULE_URL,
  },
  {
    id: "italian-challenge-open-2027",
    name: "Italian Challenge Open",
    start: "2027-05-06",
    end: "2027-05-09",
    where: "Ort noch offen, Italien",
    tourPageUrl: SCHEDULE_URL,
  },
  {
    id: "challenge-de-catalunya-2027",
    name: "Challenge de Catalunya",
    start: "2027-05-13",
    end: "2027-05-16",
    where: "Fontanals Golf Club, Girona, Spanien",
    tourPageUrl: SCHEDULE_URL,
  },
  {
    id: "challenge-de-espana-2027",
    name: "Challenge de España",
    start: "2027-05-20",
    end: "2027-05-23",
    where: "Ort noch offen, Spanien",
    tourPageUrl: SCHEDULE_URL,
  },
  {
    id: "danish-golf-challenge-2027",
    name: "Danish Golf Challenge",
    start: "2027-05-27",
    end: "2027-05-30",
    where: "Great Northern, Kerteminde, Dänemark",
    tourPageUrl: SCHEDULE_URL,
  },
  {
    id: "swiss-challenge-2027",
    name: "Swiss Challenge",
    start: "2027-06-03",
    end: "2027-06-06",
    where: "Golf Sempach, Luzern, Schweiz",
    tourPageUrl: SCHEDULE_URL,
  },
  {
    id: "raiffeisenbank-golf-challenge-2027",
    name: "Raiffeisenbank Golf Challenge",
    start: "2027-06-10",
    end: "2027-06-13",
    where: "Kaskáda Golf Resort, Brünn, Tschechien",
    tourPageUrl: SCHEDULE_URL,
  },
  {
    id: "english-open-2027",
    name: "English Open",
    start: "2027-06-17",
    end: "2027-06-20",
    where: "The Vale Golf & Country Club, Worcestershire, England",
    tourPageUrl: SCHEDULE_URL,
  },
  {
    id: "blot-play9-2027",
    name: "Blot Play9",
    start: "2027-06-24",
    end: "2027-06-27",
    where: "Golf Bluegreen de Pléneuf Val André, Pléneuf, Frankreich",
    tourPageUrl: SCHEDULE_URL,
  },
  {
    id: "le-vaudreuil-golf-challenge-2027",
    name: "Le Vaudreuil Golf Challenge",
    start: "2027-07-01",
    end: "2027-07-04",
    where: "Golf PGA France du Vaudreuil, Le Vaudreuil, Frankreich",
    tourPageUrl: SCHEDULE_URL,
  },
  {
    id: "german-challenge-2027",
    name: "German Challenge powered by VcG",
    start: "2027-07-08",
    end: "2027-07-11",
    where: "Hubbelrath Golf Club, Düsseldorf, Deutschland",
    tourPageUrl: SCHEDULE_URL,
  },
  {
    id: "irish-challenge-2027",
    name: "Irish Challenge",
    start: "2027-07-29",
    end: "2027-08-01",
    where: "Killeen Castle, Co. Meath, Irland",
    tourPageUrl: SCHEDULE_URL,
  },
  {
    id: "scottish-challenge-2027",
    name: "Scottish Challenge supported by The R&A",
    start: "2027-08-05",
    end: "2027-08-08",
    where: "SCHLOSS Roxburghe, Heiton by Kelso, Schottland",
    tourPageUrl: SCHEDULE_URL,
  },
  {
    id: "estonian-challenge-2027",
    name: "Infortar Estonian Challenge",
    start: "2027-08-12",
    end: "2027-08-15",
    where: "Estonian Golf & Country Club, Jõelähtme, Estland",
    tourPageUrl: SCHEDULE_URL,
  },
  {
    id: "finnish-challenge-2027",
    name: "Vierumäki Finnish Challenge",
    start: "2027-08-19",
    end: "2027-08-22",
    where: "Cooke Course, Vierumäki, Finnland",
    tourPageUrl: SCHEDULE_URL,
  },
  {
    id: "dormy-open-2027",
    name: "Dormy Open by Creekhouse",
    start: "2027-08-26",
    end: "2027-08-29",
    where: "Askersunds Golfklubb, Åmmeberg, Schweden",
    tourPageUrl: SCHEDULE_URL,
  },
  {
    id: "rosa-challenge-tour-2027",
    name: "Rosa Challenge Tour",
    start: "2027-09-02",
    end: "2027-09-05",
    where: "Rosa Golf Club, Konopiska, Polen",
    tourPageUrl: SCHEDULE_URL,
  },
  {
    id: "european-event-2027",
    name: "European Event",
    start: "2027-09-09",
    end: "2027-09-12",
    where: "Ort noch offen, Europa",
    tourPageUrl: SCHEDULE_URL,
  },
  {
    id: "lisboa-open-2027",
    name: "Lisboa Open at PGA Aroeira",
    start: "2027-09-23",
    end: "2027-09-26",
    where: "PGA Aroeira, Lissabon, Portugal",
    tourPageUrl: SCHEDULE_URL,
  },
  {
    id: "hainan-open-2027",
    name: "Hainan Open",
    start: "2027-10-07",
    end: "2027-10-10",
    where: "Sanya Luhuitou GC, Sanya, China",
    tourPageUrl: SCHEDULE_URL,
  },
  {
    id: "jiangsu-open-2027",
    name: "Jiangsu Open",
    start: "2027-10-14",
    end: "2027-10-17",
    where: "Ort noch offen, Provinz Jiangsu, China",
    tourPageUrl: SCHEDULE_URL,
  },
  {
    id: "grand-final-2027",
    name: "Grand Final",
    start: "2027-10-28",
    end: "2027-10-31",
    where: "Mallorca, Spanien (Golfplatz noch offen)",
    tourPageUrl: SCHEDULE_URL,
  },
];
