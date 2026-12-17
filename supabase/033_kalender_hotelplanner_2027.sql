-- Kalender: alle weiteren Turniere der HotelPlanner Tour 2027 (Stand Tour-Seite 17.12.2026).
-- Run in Supabase SQL Editor. Assumes 025_kalender_events.sql.
-- 033_kalender_hotelplanner_2027.sql
--
-- Fügt nur Turniere ein, die noch nicht da sind (gleicher Name und gleiches Startdatum).
-- Mehrfach ausführen ist ungefährlich. Orte mit „noch offen“ haben keine Koordinaten,
-- sie können später im Admin unter Kalender ergänzt werden.

-- Link der ersten Turniere auf die aktuelle Kalenderseite umstellen (die Adresse mit /2027/ gibt es nicht mehr).
update public.kalender_events
  set info_url = 'https://www.europeantour.com/hotelplanner-tour/schedule', updated_at = now()
  where info_url = 'https://www.europeantour.com/hotelplanner-tour/schedule/2027/';

insert into public.kalender_events (name, start_date, end_date, location, country, lat, lon, kind, info_url)
select v.name, v.start_date, v.end_date, v.location, v.country, v.lat, v.lon, v.kind, v.info_url
from (values
  ('Indorama Ventures Open Golf Championship', date '2027-03-04', date '2027-03-07', 'Kalhaar Blues and Greens, Ahmedabad', 'Indien', 23.07, 72.47, 'turnier', 'https://www.europeantour.com/hotelplanner-tour/schedule'),
  ('DP World PGTI Open', date '2027-03-11', date '2027-03-14', 'Classic Golf & Country Club, Gurugram', 'Indien', 28.46, 77.03, 'turnier', 'https://www.europeantour.com/hotelplanner-tour/schedule'),
  ('Abu Dhabi Challenge', date '2027-04-15', date '2027-04-18', 'Al Ain Golf Club, Abu Dhabi', 'Vereinigte Arabische Emirate', 24.22, 55.77, 'turnier', 'https://www.europeantour.com/hotelplanner-tour/schedule'),
  ('UAE Challenge', date '2027-04-22', date '2027-04-25', 'Ort noch offen', 'Vereinigte Arabische Emirate', null, null, 'turnier', 'https://www.europeantour.com/hotelplanner-tour/schedule'),
  ('Egyptian Open', date '2027-04-29', date '2027-05-02', 'Madinaty Golf Club, Kairo', 'Ägypten', 30.1, 31.64, 'turnier', 'https://www.europeantour.com/hotelplanner-tour/schedule'),
  ('Italian Challenge Open', date '2027-05-06', date '2027-05-09', 'Ort noch offen', 'Italien', null, null, 'turnier', 'https://www.europeantour.com/hotelplanner-tour/schedule'),
  ('Challenge de Catalunya', date '2027-05-13', date '2027-05-16', 'Fontanals Golf Club, Cerdanya', 'Spanien', 42.38, 1.88, 'turnier', 'https://www.europeantour.com/hotelplanner-tour/schedule'),
  ('Challenge de España', date '2027-05-20', date '2027-05-23', 'Ort noch offen', 'Spanien', null, null, 'turnier', 'https://www.europeantour.com/hotelplanner-tour/schedule'),
  ('Danish Golf Challenge', date '2027-05-27', date '2027-05-30', 'Great Northern, Kerteminde', 'Dänemark', 55.45, 10.63, 'turnier', 'https://www.europeantour.com/hotelplanner-tour/schedule'),
  ('Swiss Challenge', date '2027-06-03', date '2027-06-06', 'Golf Sempach, Hildisrieden', 'Schweiz', 47.15, 8.21, 'turnier', 'https://www.europeantour.com/hotelplanner-tour/schedule'),
  ('Raiffeisenbank Golf Challenge', date '2027-06-10', date '2027-06-13', 'Kaskáda Golf Resort, Brünn', 'Tschechien', 49.29, 16.53, 'turnier', 'https://www.europeantour.com/hotelplanner-tour/schedule'),
  ('English Open', date '2027-06-17', date '2027-06-20', 'The Vale, Worcestershire', 'England', 52.16, -2.02, 'turnier', 'https://www.europeantour.com/hotelplanner-tour/schedule'),
  ('Blot Play9', date '2027-06-24', date '2027-06-27', 'Golf Bluegreen, Pléneuf-Val-André', 'Frankreich', 48.59, -2.55, 'turnier', 'https://www.europeantour.com/hotelplanner-tour/schedule'),
  ('Le Vaudreuil Golf Challenge', date '2027-07-01', date '2027-07-04', 'Golf PGA France du Vaudreuil', 'Frankreich', 49.25, 1.2, 'turnier', 'https://www.europeantour.com/hotelplanner-tour/schedule'),
  ('German Challenge powered by VcG', date '2027-07-08', date '2027-07-11', 'Golf Club Hubbelrath, Düsseldorf', 'Deutschland', 51.26, 6.92, 'turnier', 'https://www.europeantour.com/hotelplanner-tour/schedule'),
  ('Irish Challenge', date '2027-07-29', date '2027-08-01', 'Killeen Castle, Co. Meath', 'Irland', 53.53, -6.56, 'turnier', 'https://www.europeantour.com/hotelplanner-tour/schedule'),
  ('Scottish Challenge supported by The R&A', date '2027-08-05', date '2027-08-08', 'SCHLOSS Roxburghe, Kelso', 'Schottland', 55.58, -2.47, 'turnier', 'https://www.europeantour.com/hotelplanner-tour/schedule'),
  ('Infortar Estonian Challenge', date '2027-08-12', date '2027-08-15', 'Estonian Golf & Country Club, Tallinn', 'Estland', 59.45, 25.08, 'turnier', 'https://www.europeantour.com/hotelplanner-tour/schedule'),
  ('Vierumäki Finnish Challenge', date '2027-08-19', date '2027-08-22', 'Cooke Course, Vierumäki', 'Finnland', 61.11, 26.03, 'turnier', 'https://www.europeantour.com/hotelplanner-tour/schedule'),
  ('Dormy Open by Creekhouse', date '2027-08-26', date '2027-08-29', 'Askersunds Golfklubb, Åmmeberg', 'Schweden', 58.86, 14.99, 'turnier', 'https://www.europeantour.com/hotelplanner-tour/schedule'),
  ('Rosa Challenge Tour', date '2027-09-02', date '2027-09-05', 'Rosa Golf Club, Konopiska', 'Polen', 50.73, 19.03, 'turnier', 'https://www.europeantour.com/hotelplanner-tour/schedule'),
  ('European Event', date '2027-09-09', date '2027-09-12', 'Ort noch offen', 'Europa', null, null, 'turnier', 'https://www.europeantour.com/hotelplanner-tour/schedule'),
  ('Lisboa Open at PGA Aroeira', date '2027-09-23', date '2027-09-26', 'PGA Aroeira, Lissabon', 'Portugal', 38.58, -9.18, 'turnier', 'https://www.europeantour.com/hotelplanner-tour/schedule'),
  ('Hainan Open', date '2027-10-07', date '2027-10-10', 'Sanya Luhuitou GC, Sanya', 'China', 18.21, 109.5, 'turnier', 'https://www.europeantour.com/hotelplanner-tour/schedule'),
  ('Jiangsu Open', date '2027-10-14', date '2027-10-17', 'Provinz Jiangsu (Ort noch offen)', 'China', null, null, 'turnier', 'https://www.europeantour.com/hotelplanner-tour/schedule'),
  ('Grand Final', date '2027-10-28', date '2027-10-31', 'Mallorca (Golfplatz noch offen)', 'Spanien', 39.57, 2.65, 'turnier', 'https://www.europeantour.com/hotelplanner-tour/schedule')
) as v (name, start_date, end_date, location, country, lat, lon, kind, info_url)
where not exists (
  select 1 from public.kalender_events k
  where k.name = v.name and k.start_date = v.start_date
);
