export type Match = {
  id: number; homeId: number; awayId: number; home: string; away: string;
  league: string; country: string; start: string; status: string;
  homeScore?: number; awayScore?: number;
};
export type TeamStats = { played:number; gf:number; ga:number; wins:number; draws:number; losses:number };
export type Forecast = { home:number; draw:number; away:number; over15:number; over25:number; btts:number; homeXg:number; awayXg:number; sample:number };
export type Prediction = { id:string; date:string; matchId:number; home:string; away:string; market:string; selection:string; probability:number; engine:'sofascore'|'propriu'; result:null|0|1 };
const API='https://www.sofascore.com/api/v1';
const headers={Accept:'application/json'};
async function getJson(path:string){
 const response=await fetch(API+path,{headers,cache:'no-store'});
 if(!response.ok) throw new Error('SofaScore a răspuns HTTP '+response.status);
 return response.json();
}
export function localDate(d=new Date()){
 return new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Bucharest',year:'numeric',month:'2-digit',day:'2-digit'}).format(d);
}
export async function getMatches(date:string):Promise<Match[]>{
 const data=await getJson('/sport/football/scheduled-events/'+date);
 return (data.events||[]).filter((e:any)=>e.homeTeam&&e.awayTeam).map((e:any)=>({
  id:Number(e.id),homeId:Number(e.homeTeam.id),awayId:Number(e.awayTeam.id),
  home:e.homeTeam.name,away:e.awayTeam.name,league:e.tournament?.name||'Fotbal',
  country:e.tournament?.category?.name||'',start:e.startTimestamp?new Date(e.startTimestamp*1000).toISOString():'',
  status:e.status?.type||'notstarted',homeScore:e.homeScore?.current,awayScore:e.awayScore?.current
 }));
}
async function teamStats(teamId:number):Promise<TeamStats>{
 const data=await getJson('/team/'+teamId+'/events/last/0');
 const rows=(data.events||[]).filter((e:any)=>e.status?.type==='finished'&&e.homeScore?.current!==undefined&&e.awayScore?.current!==undefined).slice(0,8);
 let gf=0,ga=0,wins=0,draws=0,losses=0;
 for(const e of rows){const home=Number(e.homeTeam?.id)===teamId;const a=Number(e.homeScore.current),b=Number(e.awayScore.current);const f=home?a:b,ag=home?b:a;gf+=f;ga+=ag;if(f>ag)wins++;else if(f===ag)draws++;else losses++;}
 return {played:rows.length,gf,ga,wins,draws,losses};
}
const clamp=(x:number,a:number,b:number)=>Math.max(a,Math.min(b,x));
const fact=(n:number)=>{let v=1;for(let i=2;i<=n;i++)v*=i;return v;};
const pois=(l:number,k:number)=>Math.exp(-l)*Math.pow(l,k)/fact(k);
export function predict(home:TeamStats,away:TeamStats):Forecast|null{
 if(home.played<3||away.played<3)return null;
 const hX=clamp(((home.gf/home.played)+(away.ga/away.played))*0.52,0.2,3.8);
 const aX=clamp(((away.gf/away.played)+(home.ga/home.played))*0.48,0.2,3.8);
 let h=0,d=0,a=0,o15=0,o25=0,btts=0,total=0;
 for(let x=0;x<=8;x++)for(let y=0;y<=8;y++){const p=pois(hX,x)*pois(aX,y);total+=p;if(x>y)h+=p;else if(x===y)d+=p;else a+=p;if(x+y>=2)o15+=p;if(x+y>=3)o25+=p;if(x>0&&y>0)btts+=p;}
 return {home:100*h/total,draw:100*d/total,away:100*a/total,over15:100*o15/total,over25:100*o25/total,btts:100*btts/total,homeXg:hX,awayXg:aX,sample:home.played+away.played};
}
export async function analyseMatch(match:Match){
 const [hs,as]=await Promise.all([teamStats(match.homeId),teamStats(match.awayId)]);
 const forecast=predict(hs,as);
 return {match,hs,as,forecast};
}
export function makePredictions(data:Awaited<ReturnType<typeof analyseMatch>>[],engine:'sofascore'|'propriu'):Prediction[]{
 const out:Prediction[]=[];
 for(const item of data){if(!item.forecast)continue;const f=item.forecast;const markets=[['1X',f.home+f.draw],['X2',f.draw+f.away],['Peste 1,5 goluri',f.over15],['Peste 2,5 goluri',f.over25],['Ambele marchează',f.btts]] as [string,number][];const best=markets.filter(x=>x[1]>=62).sort((a,b)=>b[1]-a[1]).slice(0,2);
 for(const [market,probability] of best)out.push({id:engine+'-'+item.match.id+'-'+market,date:localDate(new Date(item.match.start)),matchId:item.match.id,home:item.match.home,away:item.match.away,market,selection:market,probability:probability/100,engine,result:null});
 }
 return out;
}
export function ticketPair(predictions:Prediction[],engine:'sofascore'|'propriu'){
 const sorted=[...predictions].filter(p=>p.engine===engine&&p.result===null).sort((a,b)=>b.probability-a.probability);
 const used=new Set<number>();const picks=sorted.filter(p=>{if(used.has(p.matchId))return false;used.add(p.matchId);return true;});
 return [picks.slice(0,5),picks.slice(5,10)].filter(x=>x.length>0);
}
