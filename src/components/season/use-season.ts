"use client";

import { useMemo, useSyncExternalStore } from "react";
import { seasonById, seasonOn, type Season } from "@/content/seasons";

/** Heutiges Datum in der Schweiz, egal wo die Seite geöffnet wird */
const swissDay = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Zurich" });

function subscribe(onChange: () => void) {
  const id = window.setInterval(onChange, 5 * 60 * 1000);
  return () => window.clearInterval(id);
}

const read = () => `${swissDay.format(new Date())}|${new URLSearchParams(window.location.search).get("anlass") ?? ""}`;
/** Der Server kennt keinen Anlass, sonst bliebe er im Cache hängen. */
const readServer = () => "";

export function useSeason(): Season | null {
  const key = useSyncExternalStore(subscribe, read, readServer);
  return useMemo(() => {
    if (!key) return null;
    const [day, preview] = key.split("|");
    return (preview && seasonById(preview, day)) || seasonOn(day);
  }, [key]);
}
