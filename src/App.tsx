import {useEffect,useMemo,useState} from 'react';
import {CapacitorHttp} from '@capacitor/core';
import {Activity,CalendarDays,ChartNoAxesCombined,House,Ticket,Settings,RefreshCw,Trash2,ChevronLeft,ShieldCheck,Circle} from 'lucide-react';
type Odd={market:string;selection:string;odd:number;source:string;probability?:number;probabilitySource?:string};
type Match={id:string;home:string;away:string;league:string;date:string;odds:Odd[]};
type Pick={match:Match;market:string;selection:string;odd:number;probability?:number;probabilitySource?:string;learnedProbability?:number;status?:'pending'|'lost'|'won';resultCheckedAt?:string};
type LearningRecord={key:string;market:string;prediction:number;actual:0|1;checkedAt:string};
async function apiGet(url:string,headers:Record<string,string>={}){const r=await CapacitorHttp.get({url,headers,connectTimeout:20000, readTimeout:20000});if(r.status<200||r.status>=300)throw Error('HTTP '+r.status);return r.data;}
async function apiPost(url:string,data:any){const r=await CapacitorHttp.post({url,headers:{'Content-Type':'application/json'},data,connectTimeout:20000,readTimeout:20000});if(r.status<200||r.status>=300)throw Error('HTTP '+r.status);return r.data;}
const days=Array.from({length:3},(_,i)=>{const d=new Date();d.setDate(d.getDate()+i);return d});
const iso=(d:Date)=>{const x=new Date(d);return x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0')};
const fmt=(s:string)=>new Date(s).toLocaleString('ro-RO',{weekday:'short',day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'});
const SUPPORTED_MARKET_GROUPS=[
 'Rezultat final 1X2','Pauză/Final 1X2','Câștigător prima repriză 1X2','Câștigător repriza a doua 1X2',
 'Goluri total 1–3','Goluri total 1–4','Goluri total 1–5','Goluri total 2–3','Goluri total 2–4','Goluri total 2–6','Goluri total 3–5','Goluri total 3–6',
 'Ambele echipe marchează','Ambele echipe nu marchează','Goluri gazde 1–3','Goluri oaspeți 1–3',
 'Goluri prima repriză 1–3','Goluri prima repriză 2–4','Goluri prima repriză 3–5',
 'Goluri repriza a doua 1–3','Goluri repriza a doua 2–4','Goluri repriza a doua 3–5',
 'Cartonașe gazde 1–3','Cartonașe gazde 1–5','Cartonașe gazde 1–7',
 'Cartonașe oaspeți 1–3','Cartonașe oaspeți 1–5','Cartonașe oaspeți 1–7',
 'Cornere total/echipe'
] as const;
const isExcludedMarket=(market:string,selection='')=>/(correct\s*score|exact\s*score|scor\s*corect|handicap|spread|asian|\bhcp\b|player\s*cards|cartonașe?\s*jucător)/i.test(String(market||'')+' '+String(selection||''));
const isGoalRangeMarket=(market:string)=>/(goal\s*range|goals?\s*range|total\s*goals?\s*range|multigol|interval\s*(de\s*)?goluri|band)/i.test(String(market||''));
const allowedOdd=(odd:Odd)=>{
 const market=String(odd.market||'').toLowerCase(),selection=String(odd.selection||'').toLowerCase();
 if(isExcludedMarket(market,selection))return false;
 const combined=market+' '+selection;
 const result=/match winner|match result|full.?time result|1x2|rezultatul (?:final|meciului)|winner/i.test(market);
 const half=/first half|1st half|half.?time|prima repriză/i.test(market);
 const second=/second half|2nd half|repriza a doua/i.test(market);
 const psf=/half.?time.?full.?time|ht\s*[\\/&-]\s*ft|pauză.?final/i.test(market);
 const btts=/both teams|btts|ambele echipe/i.test(market);
 const goals=/goal|goluri|multigol|over.?under/i.test(market)||isGoalRangeMarket(market);
 const cards=/card|cartonaș/i.test(market);
 const corners=/corner|cornere/i.test(market);
 if(result&&!half&&!second&&!psf)return /^(1|x|2|home|draw|away|gazde|oaspeți|egal)$/i.test(selection)||/match winner|match result|full.?time result|1x2|rezultatul/i.test(market);
 if(psf)return true;
 if((half||second)&&/winner|result|câștigător|rezultat/i.test(market))return /^(1|x|2|home|draw|away|gazde|oaspeți|egal)$/i.test(selection);
 if(btts)return /^(yes|no|da|nu|gg|ng)$/i.test(selection)||/both teams to score|btts/i.test(market);
 if(goals){
  const range=combined.match(/(\d+)\s*[-–]\s*(\d+)/);
  if(!range)return false;
  const pair=range[1]+'-'+range[2];
  const allowed=['1-3','1-4','1-5','2-3','2-4','2-6','3-5','3-6'];
  if(half||second)return false;
  return allowed.includes(pair);
 }
 if(cards||corners){
  const range=combined.match(/(\d+)\s*[-–]\s*(\d+)/);
  if(!range)return false;
  const pair=range[1]+'-'+range[2];
  if(cards)return ['1-3','1-5','1-7'].includes(pair);
  return ['1-3','1-5','1-7','2-4','3-5','3-6','4-6','5-7','6-8','7-9','8-10'].includes(pair);
 }
 return false;
};
const roText=(value:string)=>{
 const raw=String(value??'').trim(); if(!raw)return raw;
 const key=raw.toLowerCase().replace(/[–—]/g,'-').replace(/\s+/g,' ').trim();
 const exact:Record<string,string>={
  'match winner':'Rezultatul meciului (1X2)','1x2':'Rezultatul meciului (1X2)','full time result':'Rezultatul final','match result':'Rezultatul meciului',
  'home':'Gazde','away':'Oaspeți','draw':'Egal','yes':'Da','no':'Nu','odd':'Număr impar','even':'Număr par',
  'both teams to score':'Ambele echipe marchează','both teams score':'Ambele echipe marchează',
  'double chance':'Șansă dublă','half time/full time':'Pauză/Final','ht/ft':'Pauză/Final',
  'first half winner':'Câștigătorul primei reprize','1st half winner':'Câștigătorul primei reprize',
  'second half winner':'Câștigătorul reprizei a doua','2nd half winner':'Câștigătorul reprizei a doua',
  'goals over/under':'Total goluri – Peste/Sub','total goals':'Total goluri','total':'Total goluri',
  'goal range':'Interval de goluri','goals range':'Interval de goluri','total goals range':'Interval de goluri','total goals band':'Interval de goluri','multigol':'Interval de goluri','yellow cards':'Cartonașe galbene','red cards':'Cartonașe roșii','total cards':'Total cartonașe','cards':'Cartonașe','player cards':'Cartonașe jucător','team cards':'Cartonașe echipă',
  'odd/even':'Număr impar/par','team to score first':'Prima echipă care marchează','first team to score':'Prima echipă care marchează',
  'last team to score':'Ultima echipă care marchează','clean sheet':'Fără gol primit','winning margin':'Diferența victoriei',
  'result':'Rezultatul meciului','1st half':'Prima repriză','2nd half':'Repriza a doua',
  'over 0.5 goals':'Peste 0,5 goluri','under 0.5 goals':'Sub 0,5 goluri'
 };
 if(exact[key])return exact[key];
 let s=raw
  .replace(/Goals Over\/Under First Half (Over|Under)\s*([\d.]+)/ig,(_,side,n)=>'Total goluri – prima repriză: '+(side.toLowerCase()==='over'?'Peste ':'Sub ')+n.replace('.',','))
  .replace(/Goals Over\/Under Second Half (Over|Under)\s*([\d.]+)/ig,(_,side,n)=>'Total goluri – repriza a doua: '+(side.toLowerCase()==='over'?'Peste ':'Sub ')+n.replace('.',','))
  .replace(/Total Goals? (?:Band|Range)\s*([\d.]+)\s*[-–]\s*([\d.]+)/ig,(_,a,b)=>'Interval de goluri '+a.replace('.',',')+'–'+b.replace('.',','))
  .replace(/Goals? (?:Band|Range)\s*([\d.]+)\s*[-–]\s*([\d.]+)/ig,(_,a,b)=>'Interval de goluri '+a.replace('.',',')+'–'+b.replace('.',','))
  .replace(/Both Teams to Score/ig,'Ambele echipe marchează')
  .replace(/Both Teams Score/ig,'Ambele echipe marchează')
  .replace(/Goal Range|Goals Range|Total Goals Range|Multigol/ig,'Interval de goluri')
  .replace(/Goals Over\/Under|Over\/Under/ig,'Total goluri – Peste/Sub')
  .replace(/Second Half Winner/ig,'Câștigătorul reprizei a doua')
  .replace(/First Half Winner/ig,'Câștigătorul primei reprize')
  .replace(/1st Half/ig,'Prima repriză').replace(/2nd Half/ig,'Repriza a doua')
  .replace(/First Half/ig,'Prima repriză').replace(/Second Half/ig,'Repriza a doua')
  .replace(/Half Time/ig,'Pauză').replace(/Full Time/ig,'Final')
  .replace(/Match Winner|Match Result/ig,'Rezultatul meciului')
  .replace(/Double Chance/ig,'Șansă dublă')
  .replace(/Total Goals/ig,'Total goluri').replace(/Goals/ig,'Goluri')
  .replace(/Over/ig,'Peste').replace(/Under/ig,'Sub')
  .replace(/Home/ig,'Gazde').replace(/Away/ig,'Oaspeți').replace(/Draw/ig,'Egal')
  .replace(/Yes/ig,'Da').replace(/No/ig,'Nu')
  .replace(/Odd\/Even/ig,'Număr impar/par')
  .replace(/\bGG\b/ig,'Ambele echipe marchează').replace(/\bNG\b/ig,'Nu marchează ambele echipe')
  .replace(/\bBTTS\b/ig,'Ambele echipe marchează')
  .replace(/(\d+)\.(\d+)/g,'$1,$2');
 return s;
};
const goalRangeLabel=(value:string)=>{
 const raw=String(value??'').trim();
 const range=raw.match(/(\d+(?:[.,]\d+)?)\s*[-–]\s*(\d+(?:[.,]\d+)?)/);
 if(!range)return roText(raw);
 return 'Interval de goluri '+range[1].replace('.',',')+'–'+range[2].replace('.',',');
};
const dedupeOdds=(odds:Odd[])=>{
 const map=new Map<string,Odd>();
 for(const odd of odds){
  const market=String(odd.market||'').toLowerCase().replace(/ht\s*[-\\/&]\s*ft|half.?time.?full.?time|pauză.?final|ht\/ft double/g,'pauza-final').replace(/[^a-z0-9ăâîșț]+/g,' ').trim();
  const selection=String(odd.selection||'').toLowerCase().replace(/[^a-z0-9ăâîșț]+/g,' ').trim();
  const key=market+'|'+selection;
  const old=map.get(key);
  if(!old||odd.odd>old.odd)map.set(key,odd);
 }
 return [...map.values()];
};
const formatPick=(market:string,selection:string,home:string,away:string)=>{
 const m=String(market||''),s=String(selection||'').trim();
 const isHalfFinal=/ht\s*[-\\/&]\s*ft|half.?time.?full.?time|pauză.?final|ht\/ft double/i.test(m);
 const result=(value:string)=>{
  const v=value.trim().toLowerCase().replace(/[()]/g,'');
  if(/^(1|home|gazde|home team)$/.test(v)||v===home.toLowerCase())return '1 – Gazde ('+home+')';
  if(/^(x|draw|egal|tie)$/.test(v))return 'X – Egal';
  if(/^(2|away|oaspeți|oaspeti|away team)$/.test(v)||v===away.toLowerCase())return '2 – Oaspeți ('+away+')';
  return roText(value);
 };
 if(isHalfFinal){
  const parts=s.split(/\\s*[\\/|]\\s*/);
  if(parts.length>=2)return 'Pauză: '+result(parts[0])+'  |  Final: '+result(parts[1]);
  return 'Pauză/Final: '+roText(s)+' (selecția furnizorului; rezultat pauză și final)';
 }
 if(/match winner|match result|full.?time result|1x2|rezultatul (?:final|meciului)/i.test(m))return 'Final: '+result(s);
 return roText(m)+': '+roText(s);
};
const roError=(error:unknown)=>{
 const raw=String(error??'Eroare necunoscută');
 return raw.replace(/Error:\s*/ig,'').replace(/HTTP\s*(\d+)/ig,'răspuns HTTP $1')
  .replace(/Network request failed/ig,'Conexiunea la internet a eșuat')
  .replace(/Failed to fetch/ig,'Nu s-a putut realiza conexiunea')
  .replace(/timeout/ig,'timpul de așteptare a expirat')
  .replace(/Unauthorized/ig,'acces neautorizat')
  .replace(/Not Found/ig,'resursa nu a fost găsită')
  .replace(/Forbidden/ig,'acces interzis');
};
function App(){
 const [page,S]=useState('Meciuri'),[day,D]=useState(0),[matches,M]=useState<Match[]>([]),[busy,B]=useState(false),[msg,Q]=useState('Adaugă cheile API în Setări, apoi testează fiecare furnizor.'),[keys,K]=useState<any>(()=>JSON.parse(localStorage.getItem('fp2_keys')||'{}')),[chosen,C]=useState<Pick[]>(()=>JSON.parse(localStorage.getItem('fp2_manual')||'[]')),[tickets,T]=useState<Pick[][]>(()=>JSON.parse(localStorage.getItem('fp2_tickets')||'[[],[]]')),[detail,H]=useState<string|null>(null),[testResults,TR]=useState<Record<string,string>>({}),[telegramMsg,TM]=useState(''),[learningRecords,LR]=useState<LearningRecord[]>(()=>JSON.parse(localStorage.getItem('fp2_learning')||'[]')),[learningMsg,LM]=useState('');
 const visible=matches.filter(m=>m.date.slice(0,10)===iso(days[day]));
 const allOdds=useMemo(()=>matches.flatMap(m=>m.odds.filter(allowedOdd).map(o=>({match:m,...o}))),[matches]);
 useEffect(()=>{localStorage.setItem('fp2_keys',JSON.stringify(keys));},[keys]);
 useEffect(()=>{localStorage.setItem('fp2_manual',JSON.stringify(chosen));},[chosen]);
 useEffect(()=>{localStorage.setItem('fp2_tickets',JSON.stringify(tickets));},[tickets]);
 useEffect(()=>{localStorage.setItem('fp2_learning',JSON.stringify(learningRecords));},[learningRecords]);
 async function testApi(id:string){
  const key=keys[id];if(!key){TR(v=>({...v,[id]:'Introdu cheia API mai întâi.'}));return;}
  TR(v=>({...v,[id]:'Se testează…'}));
  try{
   let url='',headers:Record<string,string>={};
   if(id==='apiFootball'){url='https://v3.football.api-sports.io/status';headers={'x-apisports-key':key};}
   else if(id==='footballData'){url='https://api.football-data.org/v4/competitions';headers={'X-Auth-Token':key};}
   else if(id==='rundown'){const today=iso(new Date());url='https://therundown.io/api/v2/sports/events/'+today+'?sport_ids=11,12,13,14,15,16,17,18,19,33,34,44,45&market_ids=1,3&main_line=true&hide_closed=true';headers={'X-TheRundown-Key':key};} else {url='https://api.telegram.org/bot'+key+'/getMe';}
   const response=await apiGet(url,headers);if(id==='telegram'&&!response.ok)throw Error(response.description||'Token Telegram invalid');TR(v=>({...v,[id]:'Conectare reușită. Răspuns valid de la API.'}));
  }catch(e){TR(v=>({...v,[id]:'Eroare: '+roError(e)}));}
 }
 async function load(){
  B(true);Q('Se caută meciuri și cote reale…');const found:Match[]=[];const errors:string[]=[];
  for(const dt of days){const date=iso(dt);
   if(keys.apiFootball){try{
    const headers={'x-apisports-key':keys.apiFootball};
    const j=await apiGet('https://v3.football.api-sports.io/fixtures?date='+date+'&timezone=Europe%2FBucharest',headers);
    const dayMatches:Match[]=(j.response||[]).map((x:any)=>({id:'af-'+x.fixture.id,home:x.teams.home.name,away:x.teams.away.name,league:x.league.name,date:x.fixture.date,odds:[]}));
    try{
     const oj=await apiGet('https://v3.football.api-sports.io/odds?date='+date,headers);
     const byFixture=new Map<number,Odd[]>();
     for(const event of oj.response||[])for(const book of event.bookmakers||[])for(const bet of book.bets||[])for(const selection of bet.values||[]){
      const odd=Number(selection.odd);if(!Number.isFinite(odd)||odd<=1)continue;
      const list=byFixture.get(Number(event.fixture?.id))||[];
      const item:Odd={market:roText(bet.name||'Piață'),selection:roText(String(selection.value||'Selecție')),odd,source:book.name||'API-Football'};if(allowedOdd(item))list.push(item);
      byFixture.set(Number(event.fixture?.id),list);
     }
     for(const match of dayMatches){const fixtureId=Number(match.id.replace('af-',''));match.odds=dedupeOdds(byFixture.get(fixtureId)||[]);
      try{
       const pj=await apiGet('https://v3.football.api-sports.io/predictions?fixture='+fixtureId,headers);
       const pred=pj.response?.[0]?.predictions?.percent;
       if(pred){
        const pct=(v:any)=>{const n=Number(String(v??'').replace('%','').trim());return Number.isFinite(n)&&n>=0&&n<=100?n:undefined;};
        const homePct=pct(pred.home),drawPct=pct(pred.draw),awayPct=pct(pred.away);
        for(const odd of match.odds){
         if(!/match winner|1x2|match result|full.?time result|rezultatul meciului/i.test(odd.market))continue;
         const s=odd.selection.toLowerCase().trim();
         if((s===match.home.toLowerCase()||s==='1'||s.includes('home'))&&homePct!==undefined){odd.probability=homePct;odd.probabilitySource='API-Football';}
         else if((s==='draw'||s==='x'||s.includes('draw')||s.includes('egal'))&&drawPct!==undefined){odd.probability=drawPct;odd.probabilitySource='API-Football';}
         else if((s===match.away.toLowerCase()||s==='2'||s.includes('away'))&&awayPct!==undefined){odd.probability=awayPct;odd.probabilitySource='API-Football';}
        }
       }
      }catch{/* Predicțiile pot lipsi pentru unele ligi sau planuri; nu inventăm procente. */}
     }
     const withOdds=dayMatches.filter(x=>x.odds.length).length;
     if(!withOdds)errors.push('API-Football '+date+': endpoint-ul de cote nu a returnat cote pentru meciurile zilei (verifică planul și accesul la API Odds).');
    }catch(e){errors.push('Cotele API-Football '+date+': '+roError(e));}
    found.push(...dayMatches);
   }catch(e){errors.push('Meciurile API-Football '+date+': '+roError(e));}}
   if(keys.footballData){try{const j=await apiGet('https://api.football-data.org/v4/matches?dateFrom='+date+'&dateTo='+date,{'X-Auth-Token':keys.footballData});for(const x of j.matches||[])found.push({id:'fd-'+x.id,home:x.homeTeam.name,away:x.awayTeam.name,league:x.competition.name,date:x.utcDate,odds:[]});}catch(e){errors.push('Football-Data.org '+date+': '+roError(e));}}
   if(keys.rundown){try{
    const sportIds='11,12,13,14,15,16,17,18,19,33,34,44,45';
    const marketIds='1,3,4,6,7,8,9,10,11,12,94';
    const offset=new Date(date+'T12:00:00').getTimezoneOffset();
    const url='https://therundown.io/api/v2/sports/events/'+date+'?offset='+offset+'&sport_ids='+sportIds+'&market_ids='+marketIds+'&main_line=true&hide_closed=true';
    const j=await apiGet(url,{'X-TheRundown-Key':keys.rundown});
    for(const x of j.events||[]){const teams=x.teams||[];const home=teams.find((t:any)=>t.is_home)?.name||teams[0]?.name||'Gazde';const away=teams.find((t:any)=>t.is_away)?.name||teams.find((t:any)=>t!==teams[0])?.name||'Oaspeți';const odds:Odd[]=[];
     for(const market of x.markets||[])for(const participant of market.participants||[])for(const line of participant.lines||[])for(const [book,p] of Object.entries(line.prices||{}) as any){
      if(p?.price==null||p.closed_at)continue;const raw=Number(p.price);const dec=raw>0?1+raw/100:1+100/Math.abs(raw);
      const rawMarket=String(market.name||market.short_description||'Piață');const rawSelection=(participant.name||participant.participant_name||'Selecție')+(line.value!==undefined?' '+line.value:'');const item:Odd={market:roText(rawMarket),selection:isGoalRangeMarket(rawMarket)||/\\d+\\s*[-–]\\s*\\d+/.test(rawSelection)?goalRangeLabel(rawSelection):roText(rawSelection),odd:dec,source:String(book)};if(Number.isFinite(dec)&&dec>1&&allowedOdd(item))odds.push(item);
     }
     found.push({id:'rd-'+x.event_id,home,away,league:x.league?.name||x.sport?.name||'TheRundown',date:x.event_date||date+'T12:00:00Z',odds:dedupeOdds(odds)});
    }
   }catch(e){errors.push('TheRundown '+date+': '+roError(e));}}
  }
  const unique=[...new Map(found.map(x=>[x.home+'|'+x.away+'|'+x.date.slice(0,10),x])).values()];
  M(unique);const oddsCount=unique.filter(x=>x.odds.length>0).length;
  Q(unique.length?'Meciuri găsite: '+unique.length+' · '+oddsCount+' meciuri cu cote reale.'+(errors.length?' Atenție: '+errors.join(' • '):''):errors.join(' • ')||'Nu au fost găsite meciuri. Verifică API-urile.');
  B(false);
 }
 async function sendTelegram(items:Pick[],label:string){if(!items.length){TM('Biletul nu conține selecții.');return;}const token=String(keys.telegramToken||'').trim(),chat=String(keys.telegramChatId||'').trim();if(!token||!chat){TM('Completează tokenul botului și ID-ul conversației în Setări.');return;}TM('Se trimite '+label+' către Telegram…');const lines=['⚽ FOTBAL PLUS 2 — '+label,''];items.forEach((p,i)=>{lines.push((i+1)+'. '+p.match.home+' – '+p.match.away);lines.push('   '+formatPick(p.market,p.selection,p.match.home,p.match.away));lines.push('   Data: '+fmt(p.match.date)+' | Cotă: '+p.odd.toFixed(2));lines.push('');});lines.push('COTĂ TOTALĂ: '+ticketOdds(items).toFixed(2));const chance=ticketProbability(items);lines.push('ȘANSĂ furnizată de API: '+(chance===null?'indisponibilă':chance.toFixed(1)+'%'));try{const result=await apiPost('https://api.telegram.org/bot'+token+'/sendMessage',{chat_id:chat,text:lines.join('\n'),disable_web_page_preview:true});if(!result.ok)throw Error(result.description||'Telegram a refuzat mesajul');TM(label+' a fost trimis cu succes pe Telegram.');}catch(e){TM('Trimiterea a eșuat: '+roError(e));}}
 async function testTelegram(){if(!keys.telegramToken||!keys.telegramChatId){TM('Completează tokenul și ID-ul conversației.');return;}TM('Se trimite mesajul de test…');try{const result=await apiPost('https://api.telegram.org/bot'+keys.telegramToken+'/sendMessage',{chat_id:keys.telegramChatId,text:'Fotbal Plus 2: conexiunea Telegram funcționează.'});if(!result.ok)throw Error(result.description||'Eroare Telegram');TM('Conectare reușită. Mesajul de test a ajuns în Telegram.');}catch(e){TM('Test Telegram eșuat: '+roError(e));}}
 function add(p:Pick){C(v=>v.some(x=>x.match.id===p.match.id&&x.market===p.market&&x.selection===p.selection)?v:[...v,{...p,status:'pending'}]);}
 function setTicketStatus(ticketIndex:number,pickIndex:number,status:'pending'|'lost'|'won'){T(v=>v.map((ticket,i)=>i===ticketIndex?ticket.map((pick,n)=>n===pickIndex?{...pick,status}:pick):ticket));}
 function ticketOdds(items:Pick[]){return items.reduce((total,p)=>total*p.odd,1);}
 function learnedProbability(raw:number,market:string){const similar=learningRecords.filter(r=>r.market===market&&Math.abs(r.prediction*100-raw)<=5);if(similar.length<8)return raw;const wins=similar.reduce((n,r)=>n+r.actual,0);return (wins+raw/100*8)/(similar.length+8)*100;}
 function ticketProbability(items:Pick[]){if(!items.length||items.some(p=>typeof (p.learnedProbability??p.probability)!=='number'))return null;return items.reduce((total,p)=>total*((p.learnedProbability??p.probability)!/100),1)*100;}
 function buildAutomaticTicket(variant:number){
  const byMatch=new Map<string,Pick[]>();
  for(const o of allOdds){
   if(!allowedOdd(o)||!Number.isFinite(o.odd)||o.odd<=1)continue;
   const p:Pick={match:o.match,market:o.market,selection:o.selection,odd:o.odd,probability:o.probability,probabilitySource:o.probabilitySource,learnedProbability:typeof o.probability==='number'?learnedProbability(o.probability,o.market):undefined,status:'pending'};
   const list=byMatch.get(o.match.id)||[];
   if(!list.some(x=>x.market===p.market&&x.selection===p.selection))list.push(p);
   byMatch.set(o.match.id,list);
  }
  // Prefer probability explicitly supplied by the API; when absent, use the
  // bookmaker's implied probability (1 / decimal odds) only as a ranking proxy.
  const score=(p:Pick)=>typeof p.probability==='number'?p.probability:100/p.odd;
  const rank=(a:Pick,b:Pick)=>score(b)-score(a);
  // Exactly one highest-ranked market is selected for each fixture.
  const selected:Pick[]=[];
  for(const list of byMatch.values()){
   list.sort(rank);
   if(list.length)selected.push(list[0]);
  }
  // Split the best unique fixtures into two non-overlapping 15-match tickets.
  const ranked=selected.sort(rank);
  return ranked.slice(variant*15,(variant+1)*15);
 }
 function generateTicket(index:number){
  const picks=buildAutomaticTicket(index);
  T(v=>v.map((ticket,i)=>i===index?picks:ticket));
  LM(picks.length
   ?'Biletul '+(index+1)+' a fost generat cu '+picks.length+' meciuri și cote reale. Probabilitățile sunt afișate numai unde API-ul le furnizează.'
   :'Nu există momentan cote reale eligibile. Încarcă meciurile și verifică API-urile; nu au fost inventate selecții.');
 }
 function generateBothTickets(){
  const first=buildAutomaticTicket(0),second=buildAutomaticTicket(1);
  if(!first.length&&!second.length){LM('Nu există momentan cote reale eligibile pentru generarea biletelor. Încarcă meciurile și verifică furnizorii API.');return;}
  T([first,second]);
  LM('Au fost generate ambele bilete: '+first.length+' selecții în biletul 1 și '+second.length+' în biletul 2. Vezi toate meciurile, pronosticurile și cotele înainte de trimiterea pe Telegram.');
 }

 async function refreshTicketResults(){
  if(!keys.apiFootball)return;
  const pending=[...tickets.flat(),...chosen].filter(p=>(p.status||'pending')==='pending'&&p.match.id.startsWith('af-')&&new Date(p.match.date).getTime()<Date.now());
  if(!pending.length)return;
  try{
   const dates=[...new Set(pending.map(p=>p.match.date.slice(0,10)))],fixtures=new Map<string,any>();
   for(const date of dates){
    const data=await apiGet('https://v3.football.api-sports.io/fixtures?date='+date+'&timezone=Europe%2FBucharest',{'x-apisports-key':keys.apiFootball});
    for(const x of data.response||[])fixtures.set('af-'+x.fixture.id,x);
   }
   const norm=(s:string)=>String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]/g,'');
   const resolve=(p:Pick,x:any):'won'|'lost'|'pending'=>{
    const st=String(x.fixture?.status?.short||'');if(!['FT','AET','PEN'].includes(st))return 'pending';
    const hg=Number(x.goals?.home),ag=Number(x.goals?.away);if(!Number.isFinite(hg)||!Number.isFinite(ag))return 'pending';
    const m=(p.market||'').toLowerCase(),s=(p.selection||'').toLowerCase().trim();let won:boolean|undefined;
    if(/1x2|rezultatul meciului|rezultatul final|match winner|match result|full.?time result/i.test(m)){
     won=(hg>ag&&(s==='1'||s.includes('gazde')||norm(s)===norm(p.match.home)))||(hg===ag&&(s==='x'||s.includes('egal')||s==='draw'))||(ag>hg&&(s==='2'||s.includes('oaspe')||norm(s)===norm(p.match.away)));
    }else if(/ambele echipe marcheaza|both teams to score|btts/i.test(m)){won=(hg>0&&ag>0)===(/da|yes/i.test(s));}
    else if(/total goluri|over|under|peste|sub/i.test(m)){
     const line=Number((s.match(/[0-9]+(?:[.,][0-9]+)?/)||[])[0]?.replace(',','.'));
     if(Number.isFinite(line))won=(/peste|over/i.test(m+' '+s)?hg+ag>line:hg+ag<line);
    }
    return won===undefined?'pending':won?'won':'lost';
   };
   const update=(p:Pick):Pick=>{
    const x=fixtures.get(p.match.id);if(!x)return p;const status=resolve(p,x);
    return status==='pending'?p:{...p,status,resultCheckedAt:new Date().toISOString()};
   };
   const nextTickets=tickets.map(t=>t.map(update)),nextChosen=chosen.map(update);
   const completed=[...nextTickets.flat(),...nextChosen].filter(p=>p.resultCheckedAt&&!learningRecords.some(r=>r.key===p.match.id+'|'+p.market+'|'+p.selection));
   const records:LearningRecord[]=completed.filter(p=>typeof p.probability==='number').map(p=>({key:p.match.id+'|'+p.market+'|'+p.selection,market:p.market,prediction:(p.probability||0)/100,actual:p.status==='won'?1:0,checkedAt:p.resultCheckedAt||new Date().toISOString()}));
   T(nextTickets);C(nextChosen);if(records.length)LR(v=>[...v,...records]);
   if(completed.length)LM('Rezultatele oficiale au fost verificate și salvate în istoricul de învățare. Selecțiile fără rezultat final verificat rămân galbene.');
  }catch(e){LM('Actualizarea rezultatelor nu a reușit: '+roError(e));}
 }
 useEffect(()=>{refreshTicketResults();const timer=window.setInterval(()=>refreshTicketResults(),30*60*1000);const onFocus=()=>refreshTicketResults();window.addEventListener('focus',onFocus);return()=>{window.clearInterval(timer);window.removeEventListener('focus',onFocus);};},[]);
 const back=()=>S('Meciuri');
 return <div className="app">
 <header><div className="logo" aria-label="Sigla 3D Fotbal Plus 2"><svg viewBox="0 0 64 64" role="img" aria-label="Minge de fotbal 3D"><defs><radialGradient id="ball3d" cx="30%" cy="22%" r="78%"><stop offset="0%" stopColor="#ffffff"/><stop offset="38%" stopColor="#dcecff"/><stop offset="72%" stopColor="#5798e8"/><stop offset="100%" stopColor="#123d82"/></radialGradient><linearGradient id="shine3d" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff" stopOpacity=".95"/><stop offset="1" stopColor="#fff" stopOpacity="0"/></linearGradient></defs><circle cx="32" cy="32" r="29" fill="#071b3a"/><circle cx="30" cy="28" r="24" fill="url(#ball3d)" stroke="#b8ddff" strokeWidth="1.5"/><path d="M30 16l8 6-3 9h-10l-3-9zM30 16l-2-9m10 15 10-2m-13 11 5 10m-15-10-9 5m14-20 8-7" fill="#102b52" stroke="#102b52" strokeWidth="2.5" strokeLinejoin="round"/><path d="M12 24Q17 5 36 7" fill="none" stroke="url(#shine3d)" strokeWidth="4" strokeLinecap="round"/><ellipse cx="23" cy="14" rx="8" ry="3" fill="#fff" opacity=".32" transform="rotate(-28 23 14)"/></svg></div><div><b>FOTBAL PLUS <i>2</i></b><small>ANALIZĂ STATISTICĂ • DATE REALE</small></div><button className="refresh" onClick={load} aria-label="Actualizează"><RefreshCw size={18}/></button></header>
 <main><div className="hero"><span>PLATFORMĂ DE ANALIZĂ</span><h1>Fotbalul, analizat<br/><em>în profunzime.</em></h1><p>Meciuri, piețe și probabilități într-un singur loc.</p></div>
 <nav className="days">{days.map((d,i)=><button key={i} className={day===i?'sel':''} onClick={()=>D(i)}>{['Astăzi','Mâine','Poimâine'][i]}<small>{d.toLocaleDateString('ro-RO',{day:'2-digit',month:'short'})}</small></button>)}</nav>
 {page==='Meciuri'&&<><div className="section"><div><small>PROGRAM</small><h2>Meciuri disponibile</h2></div><span>{visible.length} meciuri</span></div><p className="notice">{busy?'Se încarcă…':msg}</p>{visible.map(m=><article className="match" key={m.id}><div className="league">{roText(m.league)}</div><div className="teams"><b>{m.home}</b><span>—</span><b>{m.away}</b></div><div className="meta"><span><CalendarDays size={13}/> {fmt(m.date)}</span><button onClick={()=>H(detail===m.id?null:m.id)}>Analizează</button></div>{detail===m.id&&<div className="detail"><b>Analiza meciului · {fmt(m.date)}</b>{m.odds.length?m.odds.map((o,i)=><div className="odd" key={i}><span>{formatPick(o.market,o.selection,m.home,m.away)}<small>{o.probability!==undefined?'Șansă furnizată de '+o.probabilitySource+': '+o.probability.toFixed(1)+'%':'Șansă reală indisponibilă de la furnizor'}</small></span><b>{o.odd.toFixed(2)}</b><button onClick={()=>add({match:m,market:o.market,selection:o.selection,odd:o.odd,probability:o.probability,probabilitySource:o.probabilitySource})}>Adaugă la biletul meu</button></div>):<p>Nu există cote returnate de furnizor pentru acest meci.</p>}</div>}</article>)}<button className="primary" onClick={load} disabled={busy}>{busy?'Se caută…':'Actualizează meciurile'}</button></>}
 {page==='Bilete'&&<><div className="section"><div><small>GENERATOR</small><h2>Două bilete automate</h2></div></div><p className="notice">Biletele folosesc numai meciuri și cote reale primite de la API. Probabilitățile sunt afișate numai când furnizorul le transmite; nu sunt inventate. Poți verifica toate selecțiile înainte de Telegram.</p><button className="primary" onClick={generateBothTickets} disabled={busy}>Generează ambele bilete</button>{learningMsg&&<p className="notice">{learningMsg}</p>}<div className="ticketGrid">{[0,1].map(i=>{const items=tickets[i]||[];const chance=ticketProbability(items);return <article className="match ticketCard" key={i} style={{border:'2px solid #d5a83b',background:'#fffdf5',color:'#18212f',borderRadius:14,padding:14}}><div style={{display:'flex',justifyContent:'space-between',alignItems:'center',borderBottom:'2px dashed #c9b979',paddingBottom:10}}><div><small style={{letterSpacing:2,fontWeight:800,color:'#9a7621'}}>FOTBAL PLUS 2 · BILET</small><h3 style={{margin:'5px 0'}}>Bilet automat {i+1}</h3></div><Ticket size={28}/></div><button className="primary" onClick={()=>generateTicket(i)}>Generează biletul {i+1}</button><button className="testBtn" disabled={!items.length} onClick={()=>sendTelegram(items,'Bilet automat '+(i+1))}>Trimite biletul {i+1} pe Telegram</button>{items.length?<><div style={{display:'flex',justifyContent:'space-between',gap:8,flexWrap:'wrap',padding:'12px 0',borderBottom:'1px dashed #c9b979'}}><b>Cotă totală: <strong style={{fontSize:22}}>{ticketOdds(items).toFixed(2)}</strong></b><b>Șansă combinată estimată: {chance===null?'Nu este disponibilă':chance.toFixed(4)+'%'}</b></div>{chance===null&&<small style={{display:'block',padding:'7px 0',color:'#765d26'}}>Nu există probabilități reale furnizate pentru toate selecțiile. Nu estimăm și nu inventăm șansa biletului.</small>}{items.map((p,n)=>{const status=p.status||'pending';const dot=status==='won'?'#28a45a':status==='lost'?'#df4141':'#f4c542';return <div className="pickLine" key={n} style={{borderBottom:'1px dashed #d7d0b8',padding:'10px 0',color:'#18212f',alignItems:'flex-start'}}><span style={{width:11,height:11,minWidth:11,borderRadius:'50%',background:dot,margin:'4px 9px 0 0'}}/><span style={{display:'flex',flexDirection:'column',gap:5,flex:1}}><b>{p.match.home} – {p.match.away}</b><small>{formatPick(p.market,p.selection,p.match.home,p.match.away)}</small><small>{fmt(p.match.date)} · Cotă {p.odd.toFixed(2)} · Șansă API: {p.probability===undefined?'indisponibilă':p.probability.toFixed(1)+'%'}</small></span></div>})}<div style={{display:'flex',gap:12,flexWrap:'wrap',paddingTop:10,fontSize:12}}><span>🟡 În așteptare</span><span>🔴 Meci eșuat</span><span>🟢 Meci ieșit</span></div></>:<p className="notice">Apasă butonul pentru generare. Dacă nu există cote reale, aplicația nu inventează selecții.</p>}</article>})}</div><div className="section"><div><small>ALEGERE PERSONALĂ</small><h2>Biletul meu manual</h2></div><b>{chosen.length} selecții</b></div><p className="notice">Deschide un meci în lista Meciuri, alege una dintre piețele disponibile și apasă „Adaugă la biletul meu”. Se păstrează doar cotele primite de la furnizor.</p><button className="testBtn" disabled={!chosen.length} onClick={()=>sendTelegram(chosen,'Bilet manual')}>Trimite biletul manual pe Telegram</button>{chosen.map((p,i)=><div className="pickLine" key={i}><span style={{width:11,height:11,minWidth:11,borderRadius:'50%',background:p.status==='won'?'#28a45a':p.status==='lost'?'#df4141':'#f4c542'}}/><span>{p.match.home} – {p.match.away}<small>{roText(p.market)}: {roText(p.selection)} · Cotă {p.odd.toFixed(2)} · Șansă API: {p.probability===undefined?'indisponibilă':p.probability.toFixed(1)+'%'}</small></span><button onClick={()=>C(v=>v.filter((_,n)=>n!==i))}><Trash2 size={15}/></button></div>)}</>}
 {page==='Analiză'&&<><h2>Analiză statistică</h2><p className="notice">Probabilitățile statistice vor fi afișate numai când există suficiente date verificabile. Cotele nu sunt confundate cu probabilitățile.</p><div className="stat"><ChartNoAxesCombined/><b>{matches.length}</b><span>meciuri încărcate</span></div><div className="stat"><Activity/><b>{allOdds.length}</b><span>cote disponibile azi</span></div></>}
 {page==='Setări'&&<><div className="section"><div><small>INTEGRARE DATE</small><h2>Testare API-uri</h2></div><ShieldCheck/></div><p className="notice">Testează fiecare conexiune separat. Cheile sunt salvate local pe telefon.</p>{[['apiFootball','API-Football'],['rundown','TheRundown V2'],['footballData','Football-Data.org']].map(([k,n])=><div className="apiCard" key={k}><label className="field">{n}<input type="password" value={keys[k]||''} placeholder="Cheie API" onChange={e=>K({...keys,[k]:e.target.value})}/></label><button className="testBtn" onClick={()=>testApi(k)}>Testează {n}</button>{testResults[k]&&<p className="apiResult">{testResults[k]}</p>}</div>)}<div className="apiCard"><label className="field">Token bot Telegram<input type="password" value={keys.telegramToken||''} placeholder="123456:tokenul-botului" onChange={e=>K({...keys,telegramToken:e.target.value})}/></label><label className="field">ID conversație / Chat ID<input value={keys.telegramChatId||''} placeholder="Ex.: 123456789" onChange={e=>K({...keys,telegramChatId:e.target.value})}/></label><button className="testBtn" onClick={testTelegram}>Testează și trimite mesaj de verificare</button><p className="apiResult">{telegramMsg||'Completează datele botului creat în Telegram. Tokenul și ID-ul se salvează local pe telefon.'}</p></div><button className="primary" onClick={load}>Încarcă meciurile</button></>}
 </main><footer><button className="backBottom" onClick={()=>{S('Meciuri');H(null);}}><ChevronLeft size={19}/>Înapoi</button>{[['Meciuri',House],['Analiză',ChartNoAxesCombined],['Bilete',Ticket],['Setări',Settings]].map(([n,I]:any)=><button key={n} className={page===n?'active':''} onClick={()=>S(n)}><I size={19}/>{n}</button>)}</footer></div>;
}
export default App;