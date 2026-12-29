export type GoalModelInput={homeGoalsFor:number;homeGoalsAgainst:number;awayGoalsFor:number;awayGoalsAgainst:number;leagueAverage?:number};
export type ScoreChance={score:string;probability:number};
export type MatchForecast={homeXg:number;awayXg:number;homeWin:number;draw:number;awayWin:number;btts:number;over15:number;over25:number;over35:number;under25:number;topScores:ScoreChance[];sampleLabel:string};
const clamp=(n:number,min:number,max:number)=>Math.max(min,Math.min(max,n));
const factorial=(n:number)=>{let x=1;for(let i=2;i<=n;i++)x*=i;return x};
const poisson=(lambda:number,k:number)=>Math.exp(-lambda)*Math.pow(lambda,k)/factorial(k);
export function forecastFromRecent(home:{goalsFor:number;goalsAgainst:number;played:number}|null,away:{goalsFor:number;goalsAgainst:number;played:number}|null):MatchForecast|null{
 if(!home||!away||home.played<3||away.played<3)return null;
 const hGF=home.goalsFor/home.played,hGA=home.goalsAgainst/home.played,aGF=away.goalsFor/away.played,aGA=away.goalsAgainst/away.played;
 if(![hGF,hGA,aGF,aGA].every(Number.isFinite))return null;
 const league=clamp((hGF+hGA+aGF+aGA)/4,0.65,2.2);
 const hx=clamp(((hGF+aGA)/2)*1.08,0.15,4.2),ax=clamp(((aGF+hGA)/2)*0.92,0.15,4.2);
 const scores:{h:number;a:number;p:number}[]=[];let hw=0,d=0,aw=0,btts=0,o15=0,o25=0,o35=0;
 for(let h=0;h<=8;h++)for(let a=0;a<=8;a++){const p=poisson(hx,h)*poisson(ax,a);scores.push({h,a,p});if(h>a)hw+=p;else if(h===a)d+=p;else aw+=p;if(h>0&&a>0)btts+=p;const total=h+a;if(total>=2)o15+=p;if(total>=3)o25+=p;if(total>=4)o35+=p;}
 const total=hw+d+aw;const norm=(v:number)=>100*v/total;
 return {homeXg:hx,awayXg:ax,homeWin:norm(hw),draw:norm(d),awayWin:norm(aw),btts:100*btts,over15:100*o15,over25:100*o25,over35:100*o35,under25:100*(1-o25),topScores:scores.sort((x,y)=>y.p-x.p).slice(0,5).map(x=>({score:x.h+'-'+x.a,probability:x.p*100})),sampleLabel:'Model Poisson simplificat · ultimele '+home.played+'/'+away.played+' meciuri'};
}


export type LearningSample={id:string;createdAt:string;probability:number;outcome:0|1|null;market:string;league:string};
const LEARNING_KEY='fp_learning_samples_v1';
export function readLearningSamples():LearningSample[]{try{const rows=JSON.parse(localStorage.getItem(LEARNING_KEY)||'[]');return Array.isArray(rows)?rows.filter((x:any)=>x&&Number.isFinite(x.probability)&&x.probability>=0&&x.probability<=1):[]}catch{return []}}
export function saveLearningSamples(rows:LearningSample[]){try{localStorage.setItem(LEARNING_KEY,JSON.stringify(rows.slice(-3000)))}catch(e){console.warn('Istoricul de învățare nu a putut fi salvat:',e)}}
export function calibratedProbability(raw:number,samples:LearningSample[],market:string,league:string):number{
 const now=Date.now();
 const recent=samples.filter(x=>x.outcome!==null&&Number.isFinite(Date.parse(x.createdAt))&&now-Date.parse(x.createdAt)>=0&&now-Date.parse(x.createdAt)<=90*86400000);
 const bucket=Math.floor(clamp(raw,0,1)*10);
 const sameBucket=recent.filter(x=>Math.floor(clamp(x.probability,0,1)*10)===bucket);
 const exact=sameBucket.filter(x=>x.market===market&&x.league===league);
 const sameMarket=sameBucket.filter(x=>x.market===market);
 const sameLeague=sameBucket.filter(x=>x.league===league);
 const selected=exact.length>=8?exact:sameMarket.length>=12?sameMarket:sameLeague.length>=15?sameLeague:sameBucket.length>=20?sameBucket:[];
 if(!selected.length)return clamp(raw,0,1);
 const wins=selected.reduce((sum,x)=>sum+(x.outcome===1?1:0),0);
 const observed=(wins+2)/(selected.length+4);
 const weight=Math.min(0.35,selected.length/(selected.length+30));
 return clamp(raw*(1-weight)+observed*weight,0.01,0.99);
}
export function learningMetrics(samples:LearningSample[]){
 const settled=samples.filter(x=>x.outcome!==null&&Date.now()-Date.parse(x.createdAt)<=90*86400000);
 if(!settled.length)return {count:0,accuracy:0,brier:0,days:90};
 const accuracy=settled.filter(x=>((x.probability>=0.5)?1:0)===x.outcome).length/settled.length;
 const brier=settled.reduce((s,x)=>s+Math.pow(x.probability-(x.outcome as number),2),0)/settled.length;
 return {count:settled.length,accuracy:accuracy*100,brier,days:90};
}
