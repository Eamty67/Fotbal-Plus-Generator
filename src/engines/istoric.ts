import type { Fixture } from "./types";
import type { HistoricalMatch } from "./statistici";
type Keys={apiFootball?:string};
const keys=():Keys=>{try{return JSON.parse(localStorage.getItem("bimotor_api_config")||"{}") as Keys}catch{return {}}};
async function getJson(url:string,headers:Record<string,string>={}){const r=await fetch(url,{headers:{Accept:"application/json",...headers},cache:"no-store"});if(!r.ok)throw new Error("HTTP "+r.status);return r.json();}
const cleanName=(s:string)=>s.trim().toLocaleLowerCase();
export async function loadTeamHistory(fixtures:Fixture[]):Promise<HistoricalMatch[]>{
 const ids=new Map<number,string>();for(const f of fixtures){if(f.provider==="apiFootball"){if(f.homeId)ids.set(f.homeId,f.home);if(f.awayId)ids.set(f.awayId,f.away);}}
 const cfg=keys();const apiKey=cfg.apiFootball?.trim();const rows:HistoricalMatch[]=[];const failures:string[]=[];
 if(!apiKey) throw new Error("Pentru istoricul meciurilor este necesară o cheie API-Football. TheSportsDB este doar sursă de verificare a programului și rezultatelor.");
 const teams=[...ids.entries()];if(!teams.length)throw new Error("Nu există ID-uri API-Football pentru echipele încărcate. Verifică dacă API-Football a returnat meciurile.");let cursor=0;
 const workers=Array.from({length:Math.min(4,teams.length)},async()=>{while(cursor<teams.length){const [id,name]=teams[cursor++];try{
  if(apiKey){const p=await getJson("https://v3.football.api-sports.io/fixtures?team="+id+"&last=20",{ "x-apisports-key":apiKey });if(p.errors&&Object.keys(p.errors).length)throw new Error(JSON.stringify(p.errors));for(const x of p.response??[]){if(!["FT","AET","PEN"].includes(String(x.fixture?.status?.short??"")))continue;const hg=x.goals?.home,ag=x.goals?.away;if(typeof hg!=="number"||typeof ag!=="number")continue;rows.push({id:Number(x.fixture?.id),date:Math.floor(new Date(x.fixture?.date).getTime()/1000),home:String(x.teams?.home?.name??""),away:String(x.teams?.away?.name??""),homeGoals:hg,awayGoals:ag,halfTimeHomeGoals:x.score?.halftime?.home??null,halfTimeAwayGoals:x.score?.halftime?.away??null,friendly:/friendly|club friendlies/i.test(String(x.league?.name??""))});}}

 }catch(e){failures.push(name+": "+(e instanceof Error?e.message:String(e)));}}});
 await Promise.all(workers);
 const unique=new Map<string,HistoricalMatch>();for(const m of rows){const k=[cleanName(m.home),cleanName(m.away),m.date].join("|");if(!unique.has(k))unique.set(k,m);}
 const result=[...unique.values()].sort((a,b)=>b.date-a.date);if(!result.length)throw new Error("API-Football nu a returnat rezultate istorice verificabile pentru echipele meciurilor. "+failures.join(" | "));return result;
}
