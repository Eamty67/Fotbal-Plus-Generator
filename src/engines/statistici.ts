import type { Fixture, EngineResult } from "./types";
export type HistoricalMatch = {
  id:number; date:number; home:string; away:string; homeGoals:number; awayGoals:number;
  halfTimeHomeGoals?:number|null; halfTimeAwayGoals?:number|null;
  homeCorners?:number|null; awayCorners?:number|null; homeCards?:number|null; awayCards?:number|null;
  homePossession?:number|null; awayPossession?:number|null; friendly?:boolean;
};
export type SplitStats = {
  matches:number; scored:number; conceded:number; scoredPerMatch:number|null; concededPerMatch:number|null;
  totalGoalsPerMatch:number|null; wins:number; draws:number; losses:number; winRate:number|null;
  bttsRate:number|null; over25Rate:number|null; cornersPerMatch:number|null; cardsPerMatch:number|null; possessionAverage:number|null;
};
export type TeamProfile = {team:string;last5:SplitStats;last10:SplitStats;last20:SplitStats;last40:SplitStats;all:SplitStats;home:SplitStats;away:SplitStats;homeLast10:SplitStats;awayLast10:SplitStats;activeStreak:string;history:HistoricalMatch[]};
const average=(v:number[])=>v.length?v.reduce((a,b)=>a+b,0)/v.length:null;
const pct=(h:number,n:number)=>n?h/n*100:null;
const safeAverage=(v:Array<number|null|undefined>)=>average(v.filter((x):x is number=>typeof x==="number"&&Number.isFinite(x)));
function split(team:string,rows:HistoricalMatch[],venue:"all"|"home"|"away"):SplitStats{
 const games=rows.filter(m=>venue==="all"||(venue==="home"?m.home===team:m.away===team));
 let scored=0,conceded=0,wins=0,draws=0,losses=0,btts=0,over25=0;const corners:number[]=[],cards:number[]=[],possession:number[]=[];
 for(const m of games){const h=m.home===team,gf=h?m.homeGoals:m.awayGoals,ga=h?m.awayGoals:m.homeGoals;scored+=gf;conceded+=ga;if(gf>ga)wins++;else if(gf===ga)draws++;else losses++;if(m.homeGoals>0&&m.awayGoals>0)btts++;if(m.homeGoals+m.awayGoals>2)over25++;const c=h?[m.homeCorners,m.awayCorners]:[m.awayCorners,m.homeCorners],k=h?[m.homeCards,m.awayCards]:[m.awayCards,m.homeCards],p=h?m.homePossession:m.awayPossession;if(c.every(x=>typeof x==="number"))corners.push((c[0] as number)+(c[1] as number));if(k.every(x=>typeof x==="number"))cards.push((k[0] as number)+(k[1] as number));if(typeof p==="number")possession.push(p);}
 const n=games.length;return {matches:n,scored,conceded,scoredPerMatch:n?scored/n:null,concededPerMatch:n?conceded/n:null,totalGoalsPerMatch:n?(scored+conceded)/n:null,wins,draws,losses,winRate:pct(wins,n),bttsRate:pct(btts,n),over25Rate:pct(over25,n),cornersPerMatch:safeAverage(corners),cardsPerMatch:safeAverage(cards),possessionAverage:average(possession)};
}
export function buildTeamProfile(team:string,source:HistoricalMatch[],now=Date.now()):TeamProfile{
 const normalized=team.trim().toLocaleLowerCase(),yearAgo=now-365*86400000;
 const history=source.filter(m=>!m.friendly&&m.date*1000>=yearAgo&&(m.home.trim().toLocaleLowerCase()===normalized||m.away.trim().toLocaleLowerCase()===normalized)).sort((a,b)=>b.date-a.date);
 const home=history.filter(m=>m.home.trim().toLocaleLowerCase()===normalized),away=history.filter(m=>m.away.trim().toLocaleLowerCase()===normalized);
 let streak=0,label="";if(history.length){const first=history[0],h=first.home.toLowerCase()===normalized,gf=h?first.homeGoals:first.awayGoals,ga=h?first.awayGoals:first.homeGoals,kind=gf>ga?"victorie":gf===ga?"egal":"înfrângere";for(const m of history){const isHome=m.home.toLowerCase()===normalized,a=isHome?m.homeGoals:m.awayGoals,b=isHome?m.awayGoals:m.homeGoals;if((a>b?"victorie":a===b?"egal":"înfrângere")!==kind)break;streak++;}label=streak+" "+kind+(streak===1?"":" consecutive");}
 const recent=(n:number)=>history.slice(0,n),homeRecent=home.slice(0,10),awayRecent=away.slice(0,10);return {team,last5:split(team,recent(5),"all"),last10:split(team,recent(10),"all"),last20:split(team,recent(20),"all"),last40:split(team,recent(40),"all"),all:split(team,history,"all"),home:split(team,home,"home"),away:split(team,away,"away"),homeLast10:split(team,homeRecent,"home"),awayLast10:split(team,awayRecent,"away"),activeStreak:label,history};
}
function poisson(lambda:number,g:number){let v=Math.exp(-lambda);for(let i=1;i<=g;i++)v*=lambda/i;return v;}
function distribution(h:number,a:number){const out={home:0,draw:0,away:0,btts:0,over15:0,over25:0,over35:0,over45:0,homeScore:0,awayScore:0,halfGoal:0};for(let x=0;x<=10;x++)for(let y=0;y<=10;y++){const p=poisson(h,x)*poisson(a,y),t=x+y;if(x>y)out.home+=p;else if(x===y)out.draw+=p;else out.away+=p;if(x>0&&y>0)out.btts+=p;if(t>=2)out.over15+=p;if(t>=3)out.over25+=p;if(t>=4)out.over35+=p;if(t>=5)out.over45+=p;if(x>0)out.homeScore+=p;if(y>0)out.awayScore+=p;}const half=(1-Math.exp(-(h+a)*.45));out.halfGoal=half;return out;}
/** Estimări statistice independente, nu cote și nu garanții. */
export function analyzeWithOwnEngine(fixtures:Fixture[],history:HistoricalMatch[]=[]):EngineResult[]{
 const results:EngineResult[]=[];for(const f of fixtures){const home=buildTeamProfile(f.home,history),away=buildTeamProfile(f.away,history);
 if(home.last10.matches<5||away.last10.matches<5||home.last10.scoredPerMatch===null||away.last10.scoredPerMatch===null||home.last10.concededPerMatch===null||away.last10.concededPerMatch===null){results.push({fixtureId:f.id,market:"Date insuficiente",selection:"Minimum 5 meciuri oficiale pentru fiecare echipă",probability:0,source:"propriu",explanation:f.home+": "+home.last10.matches+"/5; "+f.away+": "+away.last10.matches+"/5. Nu se estimează fără eșantion."});continue;}
 const venueReady=home.homeLast10.matches>=5&&away.awayLast10.matches>=5;const homeAttack=venueReady?home.homeLast10.scoredPerMatch:home.last10.scoredPerMatch,awayDefence=venueReady?away.awayLast10.concededPerMatch:away.last10.concededPerMatch,awayAttack=venueReady?away.awayLast10.scoredPerMatch:away.last10.scoredPerMatch,homeDefence=venueReady?home.homeLast10.concededPerMatch:home.last10.concededPerMatch;const lh=Math.max(.05,((homeAttack??0)+(awayDefence??0))/2),la=Math.max(.05,((awayAttack??0)+(homeDefence??0))/2),p=distribution(lh,la);
 const markets:Array<[string,string,number]>=[
 ["1X","Gazdele sau egal",p.home+p.draw],["X2","Oaspeții sau egal",p.draw+p.away],["12","Fără egal",p.home+p.away],
 ["1","Victorie gazde",p.home],["X","Egal",p.draw],["2","Victorie oaspeți",p.away],
 ["GG","Ambele echipe marchează",p.btts],["NG","Nu marchează ambele",1-p.btts],
 ["Peste 1.5 goluri","Minimum 2 goluri",p.over15],["Sub 1.5 goluri","Maximum 1 gol",1-p.over15],
 ["Peste 2.5 goluri","Minimum 3 goluri",p.over25],["Sub 2.5 goluri","Maximum 2 goluri",1-p.over25],
 ["Peste 3.5 goluri","Minimum 4 goluri",p.over35],["Sub 3.5 goluri","Maximum 3 goluri",1-p.over35],
 ["Peste 4.5 goluri","Minimum 5 goluri",p.over45],["Gazde marchează","Gazdele înscriu",p.homeScore],
 ["Oaspeți marchează","Oaspeții înscriu",p.awayScore],["Gol în prima repriză","Minimum un gol în prima repriză",p.halfGoal]
 ];
 for(const [market,selection,probability] of markets)results.push({fixtureId:f.id,market,selection,probability:Math.round(probability*1000)/10,source:"propriu",explanation:(venueReady?"Model Poisson pe ultimele 10 meciuri acasă/deplasare. ":"Model Poisson pe ultimele 10 meciuri generale; eșantionul acasă/deplasare este sub 5. ")+f.home+": "+lh.toFixed(2)+" goluri estimate; "+f.away+": "+la.toFixed(2)+". Estimare orientativă, nu probabilitate garantată."});
 }return results;
}
