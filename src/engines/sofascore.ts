import type { Fixture } from "./types";

const SOFA = "https://www.sofascore.com/api/v1";
type Keys = { apiFootball?: string; footballData?: string; rundown?: string };
const readKeys = (): Keys => {
  try { return JSON.parse(localStorage.getItem("bimotor_api_config") || "{}") as Keys; }
  catch { return {}; }
};
const dayKey = (date: Date) => new Intl.DateTimeFormat("en-CA", {
  timeZone: "Europe/Bucharest", year: "numeric", month: "2-digit", day: "2-digit"
}).format(date);
const clean = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/g, "");
const kickoff = (value: string | number) => {
  const d = typeof value === "number" ? new Date(value * 1000) : new Date(value);
  return Number.isNaN(d.getTime()) ? "—" : d.toLocaleTimeString("ro-RO", {
    hour: "2-digit", minute: "2-digit", timeZone: "Europe/Bucharest"
  });
};
async function json(url: string, headers: Record<string,string> = {}) {
  const r = await fetch(url, { headers: { Accept: "application/json", ...headers }, cache: "no-store" });
  if (!r.ok) throw new Error("HTTP " + r.status);
  return r.json();
}
async function sofaFixtures(date: Date): Promise<Fixture[]> {
  const day = dayKey(date);
  const p = await json(`${SOFA}/sport/football/scheduled-events/${day}`);
  return (p.events ?? []).map((e: any) => ({
    id: Number(e.id), home: String(e.homeTeam?.name ?? "Gazde"), homeId: Number(e.homeTeam?.id ?? 0) || undefined,
    away: String(e.awayTeam?.name ?? "Oaspeți"), awayId: Number(e.awayTeam?.id ?? 0) || undefined, timestamp: Number(e.startTimestamp ?? 0),
    tournament: String(e.tournament?.name ?? "Competiție"),
    status: String(e.status?.description ?? "Programat")
  }));
}
async function apiFootball(date: string, key: string): Promise<Fixture[]> {
  const p = await json("https://v3.football.api-sports.io/fixtures?date=" + date + "&timezone=Europe%2FBucharest",
    { "x-apisports-key": key });
  if (p.errors && Object.keys(p.errors).length) throw new Error(JSON.stringify(p.errors));
  return (p.response ?? []).map((x: any) => ({
    id: Number(x.fixture?.id), home: String(x.teams?.home?.name ?? "Gazde"), homeId: Number(x.teams?.home?.id ?? 0) || undefined,
    away: String(x.teams?.away?.name ?? "Oaspeți"), awayId: Number(x.teams?.away?.id ?? 0) || undefined,
    timestamp: Math.floor(new Date(x.fixture?.date).getTime() / 1000),
    tournament: String(x.league?.name ?? "Competiție"),
    status: String(x.fixture?.status?.long ?? "Programat")
  }));
}
async function footballData(date: string, key: string): Promise<Fixture[]> {
  const p = await json("https://api.football-data.org/v4/matches?dateFrom=" + date + "&dateTo=" + date,
    { "X-Auth-Token": key });
  return (p.matches ?? []).map((x: any) => ({
    id: Number(x.id), home: String(x.homeTeam?.name ?? "Gazde"), homeId: Number(x.homeTeam?.id ?? 0) || undefined,
    away: String(x.awayTeam?.name ?? "Oaspeți"), awayId: Number(x.awayTeam?.id ?? 0) || undefined,
    timestamp: Math.floor(new Date(x.utcDate).getTime() / 1000),
    tournament: String(x.competition?.name ?? "Competiție"),
    status: String(x.status ?? "SCHEDULED")
  }));
}
async function rundown(date: string, key: string): Promise<Fixture[]> {
  const d = new Date(date + "T12:00:00+02:00");
  const offset = d.getTimezoneOffset();
  const url = "https://therundown.io/api/v2/sports/events/" + date +
    "?sport_ids=11,12,13,14,15,16,17,18,19,33,34,44,45&offset=" + offset +
    "&market_ids=1,3,4,5,6,7,8,9,10,11,12,94&main_line=true&hide_closed=true";
  const p = await json(url, { "X-TheRundown-Key": key });
  return (p.events ?? []).map((e: any, i: number) => {
    const teams = e.teams ?? [];
    const home = teams.find((t: any) => t.is_home) ?? teams[0] ?? {};
    const away = teams.find((t: any) => t.is_away) ?? teams.find((t: any) => t !== home) ?? {};
    const ts = new Date(e.event_date ?? "").getTime();
    return {
      id: Number.parseInt(String(e.event_id ?? e.id ?? i).replace(/[^0-9a-f]/gi, "").slice(0, 8), 16) || 900000000 + i,
      home: String(home.name ?? "Gazde"), away: String(away.name ?? "Oaspeți"),
      timestamp: Number.isFinite(ts) ? Math.floor(ts / 1000) : 0,
      tournament: String(e.league?.name ?? e.sport?.name ?? "Competiție"),
      status: String(e.event_status ?? "Programat")
    };
  });
}
function merge(rows: Fixture[]): Fixture[] {
  const result = new Map<string, Fixture>();
  for (const f of rows) {
    const key = clean(f.home) + "|" + clean(f.away) + "|" +
      new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Bucharest", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(f.timestamp * 1000));
    if (!result.has(key)) result.set(key, f);
  }
  return [...result.values()].filter(f => f.timestamp > 0).sort((a,b) => a.timestamp - b.timestamp);
}
export async function getFixtures(date: Date): Promise<Fixture[]> {
  const key = dayKey(date);
  const keys = readKeys();
  const jobs: Promise<Fixture[]>[] = [sofaFixtures(date)];
  const labels = ["SofaScore"];
  if (keys.apiFootball?.trim()) { jobs.push(apiFootball(key, keys.apiFootball.trim())); labels.push("API-Football"); }
  if (keys.footballData?.trim()) { jobs.push(footballData(key, keys.footballData.trim())); labels.push("Football-Data.org"); }
  if (keys.rundown?.trim()) { jobs.push(rundown(key, keys.rundown.trim())); labels.push("TheRundown V2"); }
  const settled = await Promise.allSettled(jobs);
  const rows: Fixture[] = [];
  const errors: string[] = [];
  settled.forEach((item, i) => {
    if (item.status === "fulfilled") rows.push(...item.value);
    else errors.push(labels[i] + ": " + (item.reason instanceof Error ? item.reason.message : String(item.reason)));
  });
  const fixtures = merge(rows);
  if (!fixtures.length) {
    const configured = labels.length > 1;
    throw new Error(configured
      ? "Niciun furnizor nu a returnat meciuri. " + errors.join(" | ")
      : "SofaScore este blocat. Deschide API-uri și configurează cel puțin un furnizor alternativ (API-Football, Football-Data.org sau TheRundown V2).");
  }
  return fixtures;
}
export async function getUpcomingFixtures(): Promise<Fixture[]> {
  const dates = [0,1,2].map(offset => { const d = new Date(); d.setDate(d.getDate() + offset); return d; });
  const results = await Promise.all(dates.map(getFixtures));
  return merge(results.flat());
}
