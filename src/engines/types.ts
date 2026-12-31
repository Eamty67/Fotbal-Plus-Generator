export type Fixture = { id: number; home: string; away: string; timestamp: number; tournament: string; status: string };
export type EngineResult = { fixtureId: number; market: string; selection: string; probability: number; source: "sofascore" | "propriu"; explanation: string };
