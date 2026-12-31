import type { EngineResult, Fixture } from "./types";
/** Motor determinist separat. Nu inventează cote sau statistici lipsă; până la conectarea istoricului valid returnează explicit lipsa datelor. */
export function analyzeWithOwnEngine(fixtures: Fixture[]): EngineResult[] {
  return fixtures.map(f => ({ fixtureId: f.id, market: "Date insuficiente", selection: "Necesită istoric verificat", probability: 0, source: "propriu", explanation: "Motorul propriu nu publică probabilități până când nu are statistici istorice verificabile pentru ambele echipe." }));
}
