import type { Fixture } from "./types";
import type { HistoricalMatch } from "./statistici";
type Keys={apiFootball?:string};
type ApiTeam={id:number;name:string};
const keys=():Keys=>{try{return JSON.parse(localStorage.getItem("bimotor_api_config")||"{}") as Keys}catch{return {}}};
const cleanName=(s:string)=>s.trim().toLocaleLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]/g,"");
async function getJson(url:string,headers:Record<string,string>={}){const r=await fetch(url,{headers:{Accept:"application/json",...headers},cache:"no-store"});if(!r.ok){const detail=(await r.text()).slice(0,240);throw new Error("HTTP "+r.status+(detail?" — "+detail:""));}const p=await r.json();if(p.errors&&Object.keys(p.errors).length)throw new Error(JSON.stringify(p.errors));return p;}
export async function loadTeamHistory(fixtures:Fixture[]):Promise<HistoricalMatch[]>{
 const cfg=keys(),apiKey=cfg.apiFootball?.trim();if(!apiKey)throw new Error("Lipsește cheia API-Football pentru încărcarea istoricului.");
 const cachedIds:Record<string,number>=(()=>{try{return JSON.parse(localStorage.getItem("analysis_api_team_ids")||"{}")}catch{return {}}})();
 const teams=new Map<string,ApiTeam>();
 for(const f of fixtures){if(f.homeId)teams.set(cleanName(f.home),{id:f.homeId,name:f.home});if(f.awayId)teams.set(cleanName(f.away),{id:f.awayId,name:f.away});}
 const names=[...new Map(fixtures.flatMap(f=>[f.home,f.away]).map(n=>[cleanName(n),n])).entries()];
 const unresolved=names.filter(([key])=>!teams.has(key)&&!cachedIds[key]);
 let searchCursor=0;const searchWorkers=Array.from({length:Math.min(2,unresolved.length)},async()=>{while(searchCursor<unresolved.length){const [key,name]=unresolved[searchCursor++];try{const p=await getJson("https://v3.football.api-sports.io/teams?search="+encodeURIComponent(name),{"x-apisports-key":apiKey});const list=p.response??[];const exact=list.find((x:any)=>cleanName(String(x.team?.name??""))===key);const hit=exact??list[0];const id=Number(hit?.team?.id);if(id){cachedIds[key]=id;teams.set(key,{id,name});}}catch{/* alte echipe pot rămâne fără ID dacă furnizorul nu le găsește */}}});
 await Promise.all(searchWorkers);
 for(const [key,name] of names){if(!teams.has(key)&&cachedIds[key])teams.set(key,{id:Number(cachedIds[key]),name});}
 try{localStorage.setItem("analysis_api_team_ids",JSON.stringify(cachedIds));}catch{}
 if(!teams.size)throw new Error("Nu am putut identifica echipele în API-Football. Verifică numele competiției și cheia API.");
 const rows:HistoricalMatch[]=[],failures:string[]=[];const entries=[...teams.values()];let cursor=0;
 const workers=Array.from({length:Math.min(3,entries.length)},async()=>{while(cursor<entries.length){const team=entries[cursor++];try{const p=await getJson("https://v3.football.api-football.io/fixtures?team="+team.id+"&last=20",{"x-apisports-key":apiKey});for(const x of p.response??[]){if(!["FT","AET","PEN"].includes(String(x.fixture?.status?.short??"")))continue;const hg=x.goals?.home,ag=x.goals?.away;if(typeof hg!=="number"||typeof ag!=="number")continue;rows.push({id:Number(x.fixture?.id),date:Math.floor(new Date(x.fixture?.date).getTime()/1000),home:String(x.teams?.home?.name??""),away:String(x.teams?.away?.name??""),homeGoals:hg,awayGoals:ag,halfTimeHomeGoals:x.score?.halftime?.home??null,halfTimeAwayGoals:x.score?.halftime?.away??null,friendly:/friendly|club friendlies/i.test(String(x.league?.name??""))});}}catch(e){failures.push(team.name+": "+(e instanceof Error?e.message:String(e)));}}});
 await Promise.all(workers);
 const unique=new Map<string,HistoricalMatch>();for(const m of rows){const k=[cleanName(m.home),cleanName(m.away),m.date].join("|");if(!unique.has(k))unique.set(k,m);}
 const result=[...unique.values()].sort((a,b)=>b.date-a.date);if(!result.length)throw new Error("Nu am primit rezultate istorice verificabile. "+failures.join(" | "));return result;
}
