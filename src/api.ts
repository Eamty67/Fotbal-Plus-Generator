export type Fixture={id:number;league:string;country:string;home:string;away:string;kickoff:string;status:string;homeForm?:string;awayForm?:string;homeGoals?:number;awayGoals?:number;odds:Record<string,number>;source:string};
const KEY=import.meta.env.VITE_API_FOOTBALL_KEY as string|undefined;
export async function getFixtures(date:string):Promise<Fixture[]>{
 if(!KEY) return [];
 const response=await fetch('https://v3.football.api-sports.io/fixtures?date='+encodeURIComponent(date)+'&timezone=Europe%2FBucharest',{headers:{'x-apisports-key':KEY}});
 if(!response.ok) throw new Error('API-Football a răspuns cu HTTP '+response.status+'.');
 const payload=await response.json();
 if(payload.errors&&Object.keys(payload.errors).length) throw new Error('Eroare API: '+JSON.stringify(payload.errors));
 const rows=Array.isArray(payload.response)?payload.response:[];
 return rows.map((r:any)=>({id:r.fixture.id,league:r.league.name,country:r.league.country,home:r.teams.home.name,away:r.teams.away.name,kickoff:new Date(r.fixture.date).toLocaleTimeString('ro-RO',{hour:'2-digit',minute:'2-digit',timeZone:'Europe/Bucharest'}),status:r.fixture.status.short==='1H'||r.fixture.status.short==='2H'||r.fixture.status.short==='HT'?'LIVE':r.fixture.status.short,homeGoals:r.goals.home??undefined,awayGoals:r.goals.away??undefined,odds:{},source:'API-FOOTBALL'} as Fixture));
}