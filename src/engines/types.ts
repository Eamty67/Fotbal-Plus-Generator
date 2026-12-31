export type Fixture = { id:number; home:string; away:string; timestamp:number; tournament:string; status:string; homeId?:number; awayId?:number; provider?:"apiFootball"|"footballData"|"rundown"|"sportsdb" };
export type EngineResult = { fixtureId:number; market:string; selection:string; probability:number; source:"sofascore"|"propriu"; explanation:string };
