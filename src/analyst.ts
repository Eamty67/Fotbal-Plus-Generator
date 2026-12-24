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
