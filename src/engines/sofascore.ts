import type { Fixture } from "./types";
const BASE = "https://www.sofascore.com/api/v1";
export async function getFixtures(date: Date): Promise<Fixture[]> {
  const day = date.toISOString().slice(0, 10);
  const response = await fetch(`${BASE}/sport/football/scheduled-events/${day}`, { headers: { Accept: "application/json" } });
  if (!response.ok) throw new Error(`SofaScore HTTP ${response.status}`);
  const payload = await response.json() as { events?: any[] };
  return (payload.events ?? []).map((e: any) => ({ id: Number(e.id), home: String(e.homeTeam?.name ?? "Gazde"), away: String(e.awayTeam?.name ?? "Oaspeți"), timestamp: Number(e.startTimestamp ?? 0), tournament: String(e.tournament?.name ?? "Competiție"), status: String(e.status?.description ?? "Programat") }));
}
export async function getUpcomingFixtures(): Promise<Fixture[]> {
  const days = [0,1,2].map(offset => { const d = new Date(); d.setDate(d.getDate()+offset); return d; });
  const results = await Promise.all(days.map(getFixtures));
  return results.flat().sort((a,b)=>a.timestamp-b.timestamp);
}
