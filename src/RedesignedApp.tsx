import {useEffect,useMemo,useState} from 'react';
import {Activity,ArrowLeft,BarChart3,CalendarDays,ChevronRight,RefreshCw,Search,Settings,ShieldCheck,Target,Ticket,Trophy,X} from 'lucide-react';
import {getFixtures,getFixtureAnalysis,getRundownEvents,type Fixture,type MatchAnalysis} from './api';
import {forecastFromRecent} from './analyst';

type Page='home'|'matches'|'match'|'statistics'|'generator'|'settings';
type Config={apiFootball:string;theRundown:string;footballData:string;telegramToken:string;telegramChatId:string};
const emptyConfig:Config={apiFootball:'',theRundown:'',footballData:'',telegramToken:'',telegramChatId:''};
function readConfig():Config{try{return {...emptyConfig,...JSON.parse(localStorage.getItem('fp_api_config')||'{}')}}catch{return emptyConfig}}
function today(){const d=new Date();return new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Bucharest',year:'numeric',month:'2-digit',day:'2-digit'}).format(d)}
const nav:{id:Page;label:string;icon:any}[]=[{id:'home',label:'Panoramă',icon:Activity},{id:'matches',label:'Meciuri',icon:CalendarDays},{id:'statistics',label:'Statistici',icon:BarChart3},{id:'generator',label:'Generator bilete',icon:Ticket},{id:'settings',label:'Configurări',icon:Settings}];
const marketPriority=['Rezultat final','Șansă dublă','Pauză','Pauză / Final','Total goluri','Interval goluri','Ambele echipe marchează','Echipa marchează','Fără gol primit','Scor corect'];
type AutoLeg={fixture:Fixture;market:string;selection:string;bookmaker:string;odd:number;probability:number|null};
type AutoTicket={id:string;createdAt:string;legs:AutoLeg[];totalOdds:number};
function readAutoTickets():AutoTicket[]{try{return JSON.parse(localStorage.getItem('fp_auto_tickets')||'[]')}catch{return []}}
function roMarket(value:string){return value.replace(/Correct Score/gi,'Scor exact').replace(/Match Winner|Full Time Result|1X2/gi,'Rezultat final').replace(/Double Chance/gi,'Șansă dublă').replace(/Both Teams To Score|Both Teams Score|BTTS/gi,'Ambele echipe marchează').replace(/Total Goals|Goals Over\/Under|Over\/Under/gi,'Total goluri').replace(/First Half/gi,'Prima repriză').replace(/Second Half/gi,'A doua repriză').replace(/Half Time/gi,'Pauză').replace(/Asian Handicap/gi,'Handicap asiatic').replace(/Draw No Bet/gi,'Egalitate = miză returnată').replace(/Over/gi,'Peste').replace(/Under/gi,'Sub').replace(/Yes/gi,'Da').replace(/No/gi,'Nu').replace(/Home/gi,'Gazde').replace(/Away/gi,'Oaspeți')}
function roSelection(value:string){return value.replace(/\bOver\b/gi,'Peste').replace(/\bUnder\b/gi,'Sub').replace(/\bYes\b/gi,'Da').replace(/\bNo\b/gi,'Nu').replace(/\bHome\b/gi,'Gazde').replace(/\bAway\b/gi,'Oaspeți').replace(/\bDraw\b/gi,'Egal').replace(/\bOdd\b/gi,'Impar').replace(/\bEven\b/gi,'Par')}

function fixtureMarketRows(f:Fixture):MatchAnalysis['markets']{
 const rows:MatchAnalysis['markets']=[];
 for(const [label,value] of Object.entries(f.odds||{})){
  const odd=Number(value);if(!Number.isFinite(odd)||odd<=1)continue;
  const provider=label.match(/^(.*?)\s*·\s*(.*?)\s*\[([^\]]+)\]$/);
  const parts=label.split(' · ');
  rows.push({market:(provider?.[1]||parts[0]||'Piață disponibilă').trim(),selection:(provider?.[2]||parts.slice(1).join(' · ')||'Selecție').trim(),bookmaker:(provider?.[3]||f.source||'Furnizor necunoscut').trim(),odd});
 }
 return rows;
}
function mergeMarkets(primary:MatchAnalysis['markets'],fallback:MatchAnalysis['markets']){
 const unique=new Map<string,MatchAnalysis['markets'][number]>();
 for(const row of [...primary,...fallback]){
  if(!Number.isFinite(row.odd)||row.odd<=1)continue;
  const key=[row.bookmaker,row.market,row.selection,row.odd].join('|');
  if(!unique.has(key))unique.set(key,row);
 }
 return [...unique.values()];
}
function probabilityFor(row:MatchAnalysis['markets'],item:MatchAnalysis['markets'][number]){const same=row.filter(x=>x.bookmaker===item.bookmaker&&x.market===item.market);if(same.length<2)return null;const sum=same.reduce((s,x)=>s+1/x.odd,0);return sum>0?(100/item.odd)/sum*100:null}
function App(){
 const [page,setPage]=useState<Page>('home'),[previousPage,setPreviousPage]=useState<Page>('home'),[date,setDate]=useState(today()),[fixtures,setFixtures]=useState<Fixture[]>([]),[loading,setLoading]=useState(false),[error,setError]=useState(''),[query,setQuery]=useState(''),[config,setConfig]=useState(readConfig),[selected,setSelected]=useState<Fixture|null>(null),[analysis,setAnalysis]=useState<MatchAnalysis|null>(null),[analysisBusy,setAnalysisBusy]=useState(false),[analysisError,setAnalysisError]=useState(''),[marketFilter,setMarketFilter]=useState('Toate'),[picks,setPicks]=useState<{fixture:Fixture;market:string;odd:number}[]>([]);
 const [autoTickets,setAutoTickets]=useState<AutoTicket[]>(readAutoTickets),[generating,setGenerating]=useState(false),[generatorMessage,setGeneratorMessage]=useState(''),[targetSelections,setTargetSelections]=useState(15),[testingApi,setTestingApi]=useState(''),[apiTestResult,setApiTestResult]=useState<Record<string,string>>({});
 useEffect(()=>{localStorage.setItem('fp_api_config',JSON.stringify(config))},[config]);
 async function refresh(){setLoading(true);setError('');try{const rows=await getFixtures(date,config);setFixtures(rows);if(!rows.length)setError('Furnizorii nu au returnat meciuri pentru data selectată.')}catch(e){setError(e instanceof Error?e.message:'Eroare la încărcarea meciurilor.')}finally{setLoading(false)}}
 useEffect(()=>{void refresh()},[date,config.apiFootball,config.theRundown,config.footballData]);
 async function openMatch(f:Fixture){
  setPreviousPage(page);setSelected(f);setAnalysis(null);setAnalysisError('');setPage('match');setAnalysisBusy(true);
  const providerMarkets=fixtureMarketRows(f);
  try{
   if(config.apiFootball&&f.providerFixtureId&&f.homeId&&f.awayId){
    const data=await getFixtureAnalysis(f,config.apiFootball);
    const combined=mergeMarkets(data.markets,providerMarkets);
    setAnalysis({...data,markets:combined});
    if(!combined.length&&data.warnings.length)setAnalysisError('Cotele nu au putut fi încărcate: '+data.warnings.join(' · '));
   }else if(providerMarkets.length){
    setAnalysis({statistics:[],markets:providerMarkets,homeForm:null,awayForm:null,warnings:[]});
   }else{
    throw new Error('Nu există cote disponibile pentru acest meci în API-urile conectate. Verifică API-Football și TheRundown în Configurări.');
   }
  }catch(e){
   if(providerMarkets.length){
    setAnalysis({statistics:[],markets:providerMarkets,homeForm:null,awayForm:null,warnings:[]});
    setAnalysisError('Sunt afișate cotele reale primite de la '+f.source+'. Pentru statistici și forma echipelor este necesar API-Football.');
   }else setAnalysisError(e instanceof Error?e.message:'Analiza nu a putut fi încărcată.');
  }finally{setAnalysisBusy(false)}
 }
 const shown=useMemo(()=>fixtures.filter(f=>(f.home+' '+f.away+' '+f.league).toLowerCase().includes(query.toLowerCase())),[fixtures,query]);
 const forecast=analysis?forecastFromRecent(analysis.homeForm,analysis.awayForm):null;
 const markets=useMemo(()=>{if(!analysis)return [];return [...analysis.markets].sort((a,b)=>{const ia=marketPriority.findIndex(x=>a.market.toLowerCase().includes(x.toLowerCase()));const ib=marketPriority.findIndex(x=>b.market.toLowerCase().includes(x.toLowerCase()));return (ia<0?99:ia)-(ib<0?99:ib)})},[analysis]);
 function addPick(market:string,odd:number){if(!selected)return;setPicks(p=>p.some(x=>x.fixture.id===selected.id&&x.market===market)?p:[...p,{fixture:selected,market,odd}])}
 const total=picks.reduce((v,x)=>v*x.odd,1);
 useEffect(()=>{try{localStorage.setItem('fp_auto_tickets',JSON.stringify(autoTickets))}catch(e){console.error('Nu s-au putut salva biletele generate:',e)}},[autoTickets]);
 async function testApi(provider:'apiFootball'|'theRundown'|'footballData'|'telegram'){
  setTestingApi(provider);setApiTestResult(s=>({...s,[provider]:'Se testează conexiunea...'}));
  try{
   if(provider==='telegram'){
    if(!config.telegramToken||!config.telegramChatId)throw new Error('Introdu tokenul botului și Chat ID-ul.');
    const r=await fetch('https://api.telegram.org/bot'+config.telegramToken+'/sendMessage',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({chat_id:config.telegramChatId,text:'Fotbal Plus: test de conectare reușit.'}),cache:'no-store'});
    const p=await r.json();if(!r.ok||!p.ok)throw new Error('Telegram HTTP '+r.status+' · '+(p.description||'conexiune respinsă'));
    setApiTestResult(s=>({...s,telegram:'Conectat. Mesajul de test a fost trimis în Telegram.'}));
   }else if(provider==='apiFootball'){
    if(!config.apiFootball)throw new Error('Introdu cheia API-Football.');
    const r=await fetch('https://v3.football.api-sports.io/status',{headers:{'x-apisports-key':config.apiFootball},cache:'no-store'});
    const p=await r.json();if(!r.ok||p.errors&&Object.keys(p.errors).length)throw new Error('HTTP '+r.status+' · '+JSON.stringify(p.errors||p));
    setApiTestResult(s=>({...s,apiFootball:'Conectat. API-Football răspunde corect.'}));
   }else if(provider==='theRundown'){
    if(!config.theRundown)throw new Error('Introdu cheia TheRundown.');
    const p=await getRundownEvents(date,config.theRundown);setApiTestResult(s=>({...s,theRundown:'Conectat. '+(p.events||[]).length+' evenimente returnate pentru '+date+'.'}));
   }else{
    if(!config.footballData)throw new Error('Introdu tokenul Football-Data.org.');
    const r=await fetch('https://api.football-data.org/v4/matches?dateFrom='+date+'&dateTo='+date,{headers:{'X-Auth-Token':config.footballData,'Accept':'application/json'},cache:'no-store'});
    const p=await r.json();if(!r.ok)throw new Error('HTTP '+r.status+' · '+(p.message||JSON.stringify(p)));
    setApiTestResult(s=>({...s,footballData:'Conectat. '+(p.matches||[]).length+' meciuri returnate pentru '+date+'.'}));
   }
  }catch(e){setApiTestResult(s=>({...s,[provider]:'Eroare: '+(e instanceof Error?e.message:'conexiune eșuată')}));}
  finally{setTestingApi('');}
 }
 async function testAllApis(){await Promise.all([testApi('apiFootball'),testApi('theRundown'),testApi('footballData')]);}
 async function generateAutomaticTickets(){
  const candidates=fixtures.filter(f=>!['FT','AET','PEN','CANC','PST','ABD','AWD','WO','LIVE'].includes(String(f.status).toUpperCase())&&(Object.keys(f.odds||{}).length>0||(!!config.apiFootball&&!!f.providerFixtureId&&!!f.homeId&&!!f.awayId)));
  if(candidates.length<15){setGeneratorMessage('În ziua selectată sunt doar '+candidates.length+' meciuri analizabile. Sunt necesare 15 meciuri distincte. Alege o altă dată sau actualizează datele API.');return;}
  setGenerating(true);setGeneratorMessage('Scanez piețele tuturor meciurilor și compar selecțiile din fiecare piață și bookmaker. Folosesc numai cote reale.');
  try{
   const analyses=new Map<number,MatchAnalysis>();let cursor=0;
   const eligible=candidates.filter(f=>!!config.apiFootball&&!!f.providerFixtureId&&!!f.homeId&&!!f.awayId);
   const workers=Array.from({length:Math.min(3,eligible.length)},async()=>{while(cursor<eligible.length){const fixture=eligible[cursor++];try{analyses.set(fixture.id,await getFixtureAnalysis(fixture,config.apiFootball))}catch(e){console.warn('Analiză indisponibilă:',fixture.home,fixture.away,e)}}});
   await Promise.all(workers);
   const best:AutoLeg[]=[];
   for(const fixture of candidates){
    const analysis=analyses.get(fixture.id);
    const rows:{bookmaker:string;market:string;selection:string;odd:number}[]=[...(analysis?.markets||[])];
    for(const [label,value] of Object.entries(fixture.odds||{})){
     const odd=Number(value);if(!Number.isFinite(odd)||odd<=1)continue;
     const match=label.match(/^(.*?)\s*·\s*(.*?)\s*\[([^\]]+)\]$/);
     rows.push({market:match?.[1]?.trim()||label,selection:match?.[2]?.trim()||'Selecție disponibilă',bookmaker:match?.[3]?.trim()||fixture.source,odd});
    }
    const unique=new Map<string,typeof rows[number]>();
    for(const row of rows)if(Number.isFinite(row.odd)&&row.odd>1){const key=[row.bookmaker,row.market,row.selection,row.odd].join('|');if(!unique.has(key))unique.set(key,row);}
    const all=[...unique.values()];
    const scored=all.map(m=>{
      const group=all.filter(x=>x.bookmaker===m.bookmaker&&x.market===m.market);
      const implied=group.reduce((sum,x)=>sum+1/x.odd,0);
      const probability=group.length>1?(100/m.odd)/implied*100:100/m.odd;
      return {...m,probability};
    }).filter(x=>Number.isFinite(x.probability)&&x.probability>0&&x.probability<=100).sort((a,b)=>b.probability-a.probability);
    if(scored.length){const top=scored[0];best.push({fixture,market:top.market,selection:top.selection,bookmaker:top.bookmaker,odd:top.odd,probability:top.probability});}
   }
   if(best.length<15)throw new Error('Am analizat '+candidates.length+' meciuri și am găsit cote utilizabile pentru '+best.length+' meciuri distincte. Nu completez biletul cu cote inventate. Verifică dacă furnizorii returnează cote pentru cel puțin 15 partide.');
   const selected=best.sort((a,b)=>(b.probability??0)-(a.probability??0)).slice(0,15),product=selected.reduce((v,x)=>v*x.odd,1);
   const ticket:AutoTicket={id:String(Date.now()),createdAt:new Date().toISOString(),legs:selected,totalOdds:product};
   setAutoTickets(old=>[ticket,...old].slice(0,20));
   setGeneratorMessage('Bilet generat: 15 meciuri distincte, din '+candidates.length+' meciuri scanate. Cota totală: '+product.toFixed(2)+'. Selecțiile sunt ordonate după probabilitatea de piață calculată din cotele furnizate.');
  }catch(e){setGeneratorMessage(e instanceof Error?e.message:'Generatorul nu a putut construi biletul.')}
  finally{setGenerating(false)}
 }

 return <div className="new-shell">
  <aside className="new-sidebar"><div className="new-brand"><div className="new-brand-mark">⚽</div><div><b>FOTBAL <i>PLUS</i></b><small>ANALIZĂ • STATISTICĂ • COTE</small></div></div><div className="new-nav-label">MENIU PRINCIPAL</div>{nav.map(n=><button key={n.id} className={'new-nav '+(page===n.id?'active':'')} onClick={()=>{setPreviousPage(page);setPage(n.id)}}><n.icon size={18}/>{n.label}{n.id==='generator'&&picks.length>0?<span>{picks.length}</span>:null}</button>)}<div className="new-side-foot"><span className="live-dot"/> DATE ÎN TIMP REAL<small>Surse: API conectate în setări</small></div></aside>
  <main className="new-main"><header className="new-top"><div><span>FOTBAL PLUS</span><b> / {page==='match'?'FIȘA MECIULUI':nav.find(n=>n.id===page)?.label.toUpperCase()}</b></div><div className="new-top-right"><input aria-label="Data meciurilor" type="date" value={date} onChange={e=>setDate(e.target.value)}/><button className="new-icon-btn" onClick={()=>void refresh()} disabled={loading}><RefreshCw size={17} className={loading?'spin':''}/></button><button className="new-icon-btn" onClick={()=>{setPreviousPage(page);setPage('settings')}}><Settings size={17}/></button></div></header>
  <div className="new-content">
   {page==='home'&&<><div className="new-hero"><div><small>PLATFORMĂ DE ANALIZĂ FOTBALISTICĂ</small><h1>Deciziile bune încep<br/>cu <em>date reale.</em></h1><p>Deschide orice meci. Analizează forma echipelor, statisticile și cotele disponibile, piață cu piață.</p><button className="new-primary" onClick={()=>{setPreviousPage(page);setPage('matches')}}>EXPLOREAZĂ MECIURILE <ChevronRight size={17}/></button></div><div className="new-hero-ball">⚽<span>LIVE DATA</span></div></div><div className="new-kpis"><div><CalendarDays/><small>MECIURI ÎNCĂRCATE</small><b>{fixtures.length}</b></div><div><Target/><small>PIEȚE CU COTE</small><b>{fixtures.reduce((s,f)=>s+Object.keys(f.odds||{}).length,0)}</b></div><div><ShieldCheck/><small>SELECȚII MANUALE</small><b>{picks.length}</b></div><div><Trophy/><small>SURSE API CONFIGURATE</small><b>{[config.apiFootball,config.theRundown,config.footballData].filter(Boolean).length}/3</b></div></div><div className="new-section-head"><div><h2>Meciurile zilei</h2><p>Selectează un meci pentru fișa completă și piețele disponibile.</p></div><button className="new-secondary" onClick={()=>{setPreviousPage(page);setPage('matches')}}>TOATE MECIURILE <ChevronRight size={15}/></button></div><MatchList rows={shown.slice(0,6)} open={openMatch} loading={loading} error={error}/></>}
   {page==='matches'&&<><div className="new-page-title"><small>PROGRAM ȘI COTE</small><h1>Meciuri</h1><p>Alege meciul. Aplicația nu selectează pariuri în locul tău.</p></div><div className="new-search"><Search size={17}/><input placeholder="Caută echipă sau campionat..." value={query} onChange={e=>setQuery(e.target.value)}/></div><MatchList rows={shown} open={openMatch} loading={loading} error={error}/></>}
   {page==='match'&&selected&&<><div className="new-match-hero"><small>{selected.country} • {selected.league} • {selected.date?.slice(0,10)||date} • {selected.kickoff}</small><div className="new-teams"><b>{selected.home}</b><span>VS</span><b>{selected.away}</b></div><div className="new-match-meta">Sursă meci: {selected.source} · Statut: {selected.status}</div></div><div className="new-section-head"><div><h2>Analiza meciului</h2><p>Mai întâi vezi concluzia simplă, apoi poți explora cifrele și cotele detaliate.</p></div></div>{analysisBusy&&<div className="new-empty">Se încarcă statisticile și cotele...</div>}{analysisError&&<div className="new-warning">{analysisError}</div>}{forecast&&<section className="beginner-analysis">
 <div className="analysis-heading"><span className="analysis-spark">✦</span><div><small>REZUMAT PE ÎNȚELESUL TUTUROR</small><h2>Analiza pe scurt</h2></div><span className="analysis-model">MODEL STATISTIC</span></div>
 <div className="analysis-xg"><div><small>GOLURI ESTIMATE</small><strong>{forecast.homeXg.toFixed(2)}</strong><span>{selected.home}</span></div><div className="xg-track"><i style={{width:(forecast.homeXg/(forecast.homeXg+forecast.awayXg)*100)+'%'}}/></div><div><strong>{forecast.awayXg.toFixed(2)}</strong><span>{selected.away}</span></div></div>
 <p className="analysis-hint">Modelul estimează în medie aproximativ <b>{(forecast.homeXg+forecast.awayXg).toFixed(1)} goluri</b> în acest meci, folosind golurile marcate și primite în ultimele partide disponibile.</p>
 <div className="analysis-outcomes">
  <div className="outcome-card home"><small>1 · CÂȘTIGĂ GAZDELE</small><b>{forecast.homeWin.toFixed(1)}%</b><div><i style={{width:forecast.homeWin+'%'}}/></div></div>
  <div className="outcome-card draw"><small>X · EGAL</small><b>{forecast.draw.toFixed(1)}%</b><div><i style={{width:forecast.draw+'%'}}/></div></div>
  <div className="outcome-card away"><small>2 · CÂȘTIGĂ OASPEȚII</small><b>{forecast.awayWin.toFixed(1)}%</b><div><i style={{width:forecast.awayWin+'%'}}/></div></div>
 </div>
 <div className="analysis-extra"><div><small>PESTE 1,5 GOLURI</small><b>{forecast.over15.toFixed(1)}%</b></div><div><small>PESTE 2,5 GOLURI</small><b>{forecast.over25.toFixed(1)}%</b></div><div><small>AMBELE MARCHEAZĂ</small><b>{forecast.btts.toFixed(1)}%</b></div><div><small>SCORURI POSIBILE</small><b>{forecast.topScores.slice(0,3).map(x=>x.score).join(' · ')}</b></div></div>
 <div className="analysis-footnote">Estimare statistică orientativă, nu garanție. Eșantion: ultimele {analysis?.homeForm?.played||0} meciuri pentru gazde și {analysis?.awayForm?.played||0} pentru oaspeți. Nu include automat accidentări, primul 11 sau toate schimbările de cote.</div>
</section>}{analysis&&<><div className="new-section-head"><div><h2>Piețe și cote reale ({markets.length})</h2><p>Sunt afișate toate selecțiile primite de la furnizorii conectați. Probabilitatea fără marja casei apare când sunt disponibile toate selecțiile aceleiași piețe și aceluiași bookmaker.</p></div><select value={marketFilter} onChange={e=>setMarketFilter(e.target.value)}><option>Toate</option><option>Rezultat</option><option>Goluri</option><option>Ambele marchează</option></select></div><div className="market-intro"><b>Ce înseamnă aceste cifre?</b><span>Probabilitatea arată cât de des ar putea apărea un rezultat conform cotelor disponibile. Cota este plata brută pentru o unitate mizată. Nicio estimare nu garantează rezultatul.</span></div><div className="new-market-list">{markets.filter(m=>marketFilter==='Toate'||(marketFilter==='Rezultat'?/winner|match winner|1x2|result|double chance/i.test(m.market):marketFilter==='Goluri'?/goal|over|under|total/i.test(m.market):/both teams|btts/i.test(m.market))).map((m,i)=>{const p=probabilityFor(analysis.markets,m);const key=m.market+'|'+m.selection+'|'+m.bookmaker;return <div className="new-market-row" key={key}><div><b>{roMarket(m.market)}</b><small>{roSelection(m.selection)} · {m.bookmaker}</small></div><div className="new-prob">{p===null?'—':p.toFixed(1)+'%'}<small>{p===null?'Date insuficiente':'Probabilitate piață'}</small></div><div className="new-odd">{m.odd.toFixed(2)}<small>COTĂ</small></div><button onClick={()=>addPick(roMarket(m.market)+' · '+roSelection(m.selection)+' ['+m.bookmaker+']',m.odd)}>ADAUGĂ</button></div>})}{!markets.length&&<div className="new-empty">Furnizorii conectați nu au returnat cote pentru acest meci. Nu afișăm cote estimate sau inventate.</div>}</div><div className="new-section-head"><div><h2>Statistici echipe</h2><p>Ultimele cinci meciuri disponibile prin API-Football.</p></div></div><div className="new-form-grid"><TeamForm title={selected.home} data={analysis.homeForm}/><TeamForm title={selected.away} data={analysis.awayForm}/></div><div className="new-panel"><h3>Statistici meci</h3>{analysis.statistics.map(team=><div key={team.teamId}><b>{team.teamName}</b>{team.items.map(item=><div className="new-stat-line" key={item.type}><span>{item.type}</span><b>{item.value}</b></div>)}</div>)}</div></>}</>}
   {page==='statistics'&&<><div className="new-page-title"><small>FORMĂ ȘI INDICATORI</small><h1>Statistici</h1><p>Rezultatele statistice sunt calculate numai din meciurile furnizate de API.</p></div><div className="new-kpis"><div><small>MECIURI</small><b>{fixtures.length}</b></div><div><small>ECHIPE DISTINCTE</small><b>{new Set(fixtures.flatMap(f=>[f.home,f.away])).size}</b></div><div><small>MECIURI CU COTE</small><b>{fixtures.filter(f=>Object.keys(f.odds||{}).length).length}</b></div><div><small>SELECȚII ÎN BILET</small><b>{picks.length}</b></div></div><MatchList rows={shown} open={openMatch} loading={loading} error={error}/></>}
   {page==='generator'&&<><div className="new-page-title"><small>GENERATOR AUTOMAT DE BILETE</small><h1>Bilete generate automat</h1><p>Aplicația analizează meciurile, piețele și cotele reale. Nu folosește cote inventate.</p></div><div className="new-panel"><div className="new-section-head"><div><h2>Configurarea generatorului</h2><p>1 bilet automat · 15 meciuri · fără limită impusă pentru cote.</p></div></div><label className="new-api-field">NUMĂR DE MECIURI<select value={15} disabled><option value={15}>15 meciuri</option></select></label><p className="new-save-note">Pentru fiecare meci este aleasă selecția cu cea mai mare probabilitate de piață calculabilă. Cotele nu sunt filtrate sau limitate.</p><button className="new-primary" disabled={generating||loading} onClick={()=>void generateAutomaticTickets()}>{generating?'ANALIZEAZĂ ȘI GENEREAZĂ...':'GENEREAZĂ AUTOMAT BILETUL DE 15 MECIURI'} <Ticket size={17}/></button>{generatorMessage&&<div className="new-warning" style={{marginTop:14}}>{generatorMessage}</div>}</div>{autoTickets.length>0&&<><div className="new-section-head"><div><h2>Bilet generat automat</h2><p>Salvate automat pe telefon.</p></div><button className="new-secondary" onClick={()=>setAutoTickets([])}>ȘTERGE BILETELE</button></div>{autoTickets.map((t,i)=><div className="new-panel" key={t.id}><div className="new-section-head"><div><h3>BILET AUTOMAT</h3><p>{t.legs.length} selecții · cotă totală {t.totalOdds.toFixed(2)}</p></div></div>{t.legs.map((leg,j)=><div className="new-market-row" key={j}><div><b>{leg.fixture.home} – {leg.fixture.away}</b><small>{roMarket(leg.market)} · {roSelection(leg.selection)} · {leg.bookmaker}</small></div><div className="new-prob">{leg.probability?.toFixed(1)}%<small>Probabilitate piață</small></div><div className="new-odd">{leg.odd.toFixed(2)}<small>COTĂ</small></div></div>)}</div>)}</> }<div className="new-panel"><div className="new-section-head"><div><h2>Bilet manual</h2><p>{picks.length} selecții · cotă totală {picks.length?total.toFixed(2):'—'}</p></div><button className="new-secondary" onClick={()=>setPicks([])}>Golește biletul</button></div>{picks.map((p,i)=><div className="new-market-row" key={i}><div><b>{p.fixture.home} – {p.fixture.away}</b><small>{roMarket(p.market)}</small></div><div className="new-odd">{p.odd.toFixed(2)}</div><button onClick={()=>setPicks(rows=>rows.filter((_,j)=>j!==i))}>ȘTERGE</button></div>)}{!picks.length&&<div className="new-empty">Biletul manual este gol. Deschide un meci pentru a adăuga selecții.</div>}</div></>}
   {page==='settings'&&<><div className="new-page-title"><small>FURNIZORI DE DATE</small><h1>Configurări API</h1><p>Cheile existente sunt citite din stocarea locală a aplicației și păstrate la actualizare instalată peste versiunea existentă.</p></div><div className="new-panel new-settings"><button className="new-primary" disabled={!!testingApi} onClick={()=>void testAllApis()}>TESTEAZĂ TOATE CELE 3 SURSE DE FOTBAL</button><p className="new-save-note">În această versiune sunt configurate trei surse de date sportive: API-Football, TheRundown V2 și Football-Data.org. Telegram are test separat.</p><ApiField label="API-FOOTBALL" value={config.apiFootball} onChange={v=>setConfig(c=>({...c,apiFootball:v}))} hint="Cheia API-Football pentru meciuri, statistici, formă și cote."/><button className="new-secondary" disabled={testingApi==='apiFootball'} onClick={()=>void testApi('apiFootball')}>{testingApi==='apiFootball'?'SE TESTEAZĂ...':'TESTEAZĂ API-FOOTBALL'}</button>{apiTestResult.apiFootball&&<p className="new-save-note">{apiTestResult.apiFootball}</p>}<ApiField label="THE RUNDOWN API V2" value={config.theRundown} onChange={v=>setConfig(c=>({...c,theRundown:v}))} hint="Cheia TheRundown pentru evenimente și cote disponibile."/><button className="new-secondary" disabled={testingApi==='theRundown'} onClick={()=>void testApi('theRundown')}>{testingApi==='theRundown'?'SE TESTEAZĂ...':'TESTEAZĂ THE RUNDOWN'}</button>{apiTestResult.theRundown&&<p className="new-save-note">{apiTestResult.theRundown}</p>}<ApiField label="FOOTBALL-DATA.ORG" value={config.footballData} onChange={v=>setConfig(c=>({...c,footballData:v}))} hint="Token Football-Data.org pentru program și rezultate."/><button className="new-secondary" disabled={testingApi==='footballData'} onClick={()=>void testApi('footballData')}>{testingApi==='footballData'?'SE TESTEAZĂ...':'TESTEAZĂ FOOTBALL-DATA.ORG'}</button>{apiTestResult.footballData&&<p className="new-save-note">{apiTestResult.footballData}</p>}<ApiField label="TELEGRAM BOT TOKEN" value={config.telegramToken} onChange={v=>setConfig(c=>({...c,telegramToken:v}))}/><ApiField label="TELEGRAM CHAT ID" value={config.telegramChatId} onChange={v=>setConfig(c=>({...c,telegramChatId:v}))}/><button className="new-secondary" disabled={testingApi==='telegram'} onClick={()=>void testApi('telegram')}>{testingApi==='telegram'?'SE TESTEAZĂ...':'TESTEAZĂ TELEGRAM'}</button>{apiTestResult.telegram&&<p className="new-save-note">{apiTestResult.telegram}</p>}<p className="new-save-note">Salvare automată pe dispozitiv. Nu introducem cheile în codul public al repository-ului.</p></div></>}
   <button className="new-back" aria-label="Înapoi" onClick={()=>setPage(page==='match'?previousPage:(previousPage===page?'home':previousPage))} style={{position:"fixed",left:"50%",transform:"translateX(-50%)",bottom:"max(14px, env(safe-area-inset-bottom))",zIndex:1000,display:"flex",alignItems:"center",justifyContent:"center",gap:10,minWidth:150,minHeight:48,padding:"13px 24px",borderRadius:14,background:"linear-gradient(100deg,#45e2b2,#67b8ff)",border:"1px solid #8af4d6",color:"#082237",fontSize:12,fontWeight:950,boxShadow:"0 8px 28px rgba(0,0,0,.55)"}}><ArrowLeft size={18}/> ÎNAPOI</button>
  </div></main>
 </div>
}
function ApiField({label,value,onChange,hint}:{label:string;value:string;onChange:(v:string)=>void;hint?:string}){return <label className="new-api-field">{label}<input type="password" autoComplete="off" value={value} onChange={e=>onChange(e.target.value)} placeholder="Introdu cheia API"/>{hint&&<small>{hint}</small>}</label>}
function MatchList({rows,open,loading,error}:{rows:Fixture[];open:(f:Fixture)=>void;loading:boolean;error:string}){if(loading&&!rows.length)return <div className="new-empty">Se încarcă meciurile...</div>;if(error&&!rows.length)return <div className="new-warning">{error}</div>;if(!rows.length)return <div className="new-empty">Nu există meciuri returnate pentru data selectată.</div>;return <div className="new-match-list">{rows.map(f=><button className="new-match-card" key={f.id} onClick={()=>open(f)}><div className="new-league"><span/>{f.country} · {f.league}<small>{f.kickoff}</small></div><div className="new-match-teams"><b>{f.home}</b><span>VS</span><b>{f.away}</b></div><div className="new-match-bottom"><span>{Object.keys(f.odds||{}).length} cote disponibile · {f.source}</span><strong>DESCHIDE ANALIZA <ChevronRight size={14}/></strong></div></button>)}</div>}
function TeamForm({title,data}:{title:string;data:MatchAnalysis['homeForm']}){return <div className="new-panel"><h3>{title}</h3>{!data?<p>Datele de formă nu sunt disponibile.</p>:<><div className="new-form-count">{data.wins} VICTORII · {data.draws} EGALURI · {data.losses} ÎNFRÂNGERI</div><div className="new-form-pills">{data.recent.map(x=><span className={x.result} key={x.id}>{x.result}</span>)}</div><div className="new-stat-line"><span>Goluri marcate / meci</span><b>{(data.goalsFor/Math.max(1,data.played)).toFixed(2)}</b></div><div className="new-stat-line"><span>Goluri primite / meci</span><b>{(data.goalsAgainst/Math.max(1,data.played)).toFixed(2)}</b></div></>}</div>}
export default App;
