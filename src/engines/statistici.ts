import type { Fixture, EngineResult } from "./types";

export type HistoricalMatch = {
  id: number;
  date: number;
  home: string;
  away: string;
  homeGoals: number;
  awayGoals: number;
  halfTimeHomeGoals?: number | null;
  halfTimeAwayGoals?: number | null;
  homeCorners?: number | null;
  awayCorners?: number | null;
  homeCards?: number | null;
  awayCards?: number | null;
  homePossession?: number | null;
  awayPossession?: number | null;
  friendly?: boolean;
};

export type SplitStats = {
  matches: number;
  scored: number;
  conceded: number;
  scoredPerMatch: number | null;
  concededPerMatch: number | null;
  totalGoalsPerMatch: number | null;
  wins: number;
  draws: number;
  losses: number;
  winRate: number | null;
  bttsRate: number | null;
  over25Rate: number | null;
  cornersPerMatch: number | null;
  cardsPerMatch: number | null;
  possessionAverage: number | null;
};

export type TeamProfile = {
  team: string;
  last5: SplitStats;
  last10: SplitStats;
  last20: SplitStats;
  last40: SplitStats;
  all: SplitStats;
  home: SplitStats;
  away: SplitStats;
  activeStreak: string;
  history: HistoricalMatch[];
};

const average = (values: number[]) =>
  values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
const pct = (hits: number, total: number) => total ? hits / total * 100 : null;
const safeAverage = (values: Array<number | null | undefined>) =>
  average(values.filter((v): v is number => typeof v === "number" && Number.isFinite(v)));

function split(team: string, rows: HistoricalMatch[], venue: "all" | "home" | "away"): SplitStats {
  const games = rows.filter(m => venue === "all" || (venue === "home" ? m.home === team : m.away === team));
  let scored = 0, conceded = 0, wins = 0, draws = 0, losses = 0, btts = 0, over25 = 0;
  const corners: number[] = [], cards: number[] = [], possession: number[] = [];
  for (const m of games) {
    const isHome = m.home === team;
    const gf = isHome ? m.homeGoals : m.awayGoals;
    const ga = isHome ? m.awayGoals : m.homeGoals;
    scored += gf; conceded += ga;
    if (gf > ga) wins++; else if (gf === ga) draws++; else losses++;
    if (m.homeGoals > 0 && m.awayGoals > 0) btts++;
    if (m.homeGoals + m.awayGoals > 2) over25++;
    const c = isHome ? [m.homeCorners, m.awayCorners] : [m.awayCorners, m.homeCorners];
    const k = isHome ? [m.homeCards, m.awayCards] : [m.awayCards, m.homeCards];
    const p = isHome ? m.homePossession : m.awayPossession;
    if (c.every(v => typeof v === "number")) corners.push((c[0] as number) + (c[1] as number));
    if (k.every(v => typeof v === "number")) cards.push((k[0] as number) + (k[1] as number));
    if (typeof p === "number") possession.push(p);
  }
  const n = games.length;
  return {
    matches: n, scored, conceded,
    scoredPerMatch: n ? scored / n : null,
    concededPerMatch: n ? conceded / n : null,
    totalGoalsPerMatch: n ? (scored + conceded) / n : null,
    wins, draws, losses, winRate: pct(wins, n),
    bttsRate: pct(btts, n), over25Rate: pct(over25, n),
    cornersPerMatch: safeAverage(corners), cardsPerMatch: safeAverage(cards),
    possessionAverage: average(possession)
  };
}

export function buildTeamProfile(team: string, source: HistoricalMatch[], now = Date.now()): TeamProfile {
  const normalized = team.trim().toLocaleLowerCase();
  const yearAgo = now - 365 * 24 * 60 * 60 * 1000;
  const history = source
    .filter(m => !m.friendly && m.date * 1000 >= yearAgo &&
      (m.home.trim().toLocaleLowerCase() === normalized || m.away.trim().toLocaleLowerCase() === normalized))
    .sort((a, b) => b.date - a.date);
  const home = history.filter(m => m.home.trim().toLocaleLowerCase() === normalized);
  const away = history.filter(m => m.away.trim().toLocaleLowerCase() === normalized);
  const recent = (n: number) => history.slice(0, n);
  const streakRows = history;
  let streak = 0;
  let streakLabel = "";
  if (streakRows.length) {
    const first = streakRows[0];
    const gf = first.home.toLocaleLowerCase() === normalized ? first.homeGoals : first.awayGoals;
    const ga = first.home.toLocaleLowerCase() === normalized ? first.awayGoals : first.homeGoals;
    const kind = gf > ga ? "victorie" : gf === ga ? "egal" : "înfrângere";
    for (const m of streakRows) {
      const h = m.home.toLocaleLowerCase() === normalized;
      const a = h ? m.homeGoals : m.awayGoals;
      const b = h ? m.awayGoals : m.homeGoals;
      const current = a > b ? "victorie" : a === b ? "egal" : "înfrângere";
      if (current !== kind) break;
      streak++;
    }
    streakLabel = streak + " " + kind + (streak === 1 ? "" : " consecutive");
  }
  return {
    team, last5: split(team, recent(5), "all"), last10: split(team, recent(10), "all"),
    last20: split(team, recent(20), "all"), last40: split(team, recent(40), "all"),
    all: split(team, history, "all"), home: split(team, home, "home"),
    away: split(team, away, "away"), activeStreak: streakLabel, history
  };
}

function poisson(lambda: number, goals: number): number {
  let value = Math.exp(-lambda);
  for (let i = 1; i <= goals; i++) value *= lambda / i;
  return value;
}
function outcomeProbabilities(homeLambda: number, awayLambda: number) {
  let home = 0, draw = 0, away = 0, btts = 0, over25 = 0;
  const maxGoals = 10;
  for (let h = 0; h <= maxGoals; h++) for (let a = 0; a <= maxGoals; a++) {
    const p = poisson(homeLambda, h) * poisson(awayLambda, a);
    if (h > a) home += p; else if (h === a) draw += p; else away += p;
    if (h > 0 && a > 0) btts += p;
    if (h + a > 2) over25 += p;
  }
  return { home, draw, away, btts, over25 };
}

/** Motor statistic propriu. Folosește exclusiv meciuri istorice furnizate și verificabile. */
export function analyzeWithOwnEngine(fixtures: Fixture[], history: HistoricalMatch[] = []): EngineResult[] {
  const results: EngineResult[] = [];
  for (const fixture of fixtures) {
    const home = buildTeamProfile(fixture.home, history);
    const away = buildTeamProfile(fixture.away, history);
    if (home.last10.matches < 5 || away.last10.matches < 5 ||
        home.last10.scoredPerMatch === null || away.last10.scoredPerMatch === null ||
        home.last10.concededPerMatch === null || away.last10.concededPerMatch === null) {
      results.push({
        fixtureId: fixture.id, market: "Date insuficiente",
        selection: "Sunt necesare minimum 5 meciuri oficiale pentru fiecare echipă",
        probability: 0, source: "propriu",
        explanation: fixture.home + ": " + home.last10.matches + "/5 meciuri; " +
          fixture.away + ": " + away.last10.matches + "/5 meciuri. Nu generăm procente fără eșantion suficient."
      });
      continue;
    }
    const homeAttack = (home.last10.scoredPerMatch + away.last10.concededPerMatch) / 2;
    const awayAttack = (away.last10.scoredPerMatch + home.last10.concededPerMatch) / 2;
    const p = outcomeProbabilities(Math.max(.05, homeAttack), Math.max(.05, awayAttack));
    const markets: Array<[string, string, number]> = [
      ["1X2", "Victorie gazde", p.home], ["1X2", "Egal", p.draw],
      ["1X2", "Victorie oaspeți", p.away], ["GG", "Ambele echipe marchează", p.btts],
      ["Peste 2.5 goluri", "Peste 2.5", p.over25], ["Sub 2.5 goluri", "Sub 2.5", 1 - p.over25]
    ];
    for (const [market, selection, probability] of markets) results.push({
      fixtureId: fixture.id, market, selection,
      probability: Math.round(probability * 1000) / 10, source: "propriu",
      explanation: "Estimare Poisson pe baza ultimelor 10 meciuri oficiale disponibile; " +
        fixture.home + " goluri marcate " + home.last10.scoredPerMatch.toFixed(2) +
        "/meci, primite " + home.last10.concededPerMatch.toFixed(2) +
        "/meci; " + fixture.away + " marcate " + away.last10.scoredPerMatch.toFixed(2) +
        "/meci, primite " + away.last10.concededPerMatch.toFixed(2) + "/meci."
    });
  }
  return results;
}
