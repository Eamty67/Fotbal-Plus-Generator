import type { EngineResult, Fixture } from "./types";
import { analyzeWithOwnEngine as analyze } from "./statistici";
import type { HistoricalMatch } from "./statistici";

/** Motorul propriu rămâne independent de SofaScore și nu inventează statistici sau cote. */
export function analyzeWithOwnEngine(fixtures: Fixture[], history: HistoricalMatch[] = []): EngineResult[] {
  return analyze(fixtures, history);
}

export type { HistoricalMatch } from "./statistici";
