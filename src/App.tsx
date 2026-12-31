import {useEffect,useMemo,useState} from 'react';
import {Activity,CalendarDays,CheckCircle2,Clock3,Home,Plus,RefreshCw,Search,Settings2,Ticket,TrendingUp,Trash2,AlertCircle,Send,ChevronDown,ArrowLeft,X} from 'lucide-react';
import {getFixtures,getFixtureAnalysis,type Fixture,type MatchAnalysis} from './api';

type Page='azi'|'meciuri'|'analiza'|'bilete'|'setari';
type Config={rundown:string;sports:string;footballData:string;telegramToken:string;telegramChat:string};
type Pick={id:string;fixture:Fixture;market:string;selection:string;bookmaker:string;odd:number;probability:number|null};
type SavedTicket={id:string;createdAt:string;picks:Pick[]};
const blank:Config={rundown:'',sports:'',footballData:'',telegramToken:'',telegramChat:''};
const readConfig=():Config=>{try{const x=JSON.parse(localStorage.getItem('fp_api_config')||'{}');return {rundown:x.theRundown||x.rundown||'',sports:x.apiFootball||x.sports||'',footballData:x.footballData||'',telegramToken:x.telegramToken||'',telegramChat:x.telegramChat||''};}catch{return blank;}};
const readArray=<T,>(key:string):T[]=>{try{const x=JSON.parse(localStorage.getItem(key)||'[]');return Array.isArray(x)?x:[];}catch{return [];}};
const dayKey=(n:number)=>{const d=new Date();d.setDate(d.getDate()+n);return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');};
const dayLabel=(n:number)=>['Astăzi','Mâine','Poimâine'][n];
const fixtureDate=(f:Fixture)=>{if(!f.date)return '';const d=new Date(f.date);if(Number.isNaN(d.getTime()))return f.date.slice(0,10);return new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Bucharest',year:'numeric',month:'2-digit',day:'2-digit'}).format(d);};
const fixtureKey=(f:Fixture)=>String(f.id)+'|'+f.home+'|'+f.away;
const clean=(s:string)=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]/g,'');
const pct=(v:number|null)=>v===null?'—':(v*100).toFixed(1)+'%';
const totalOdds=(picks:Pick[])=>picks.reduce((n,p)=>n*p.odd,1);
function impliedProbability(target:MatchAnalysis['markets'][number],markets:MatchAnalysis['markets']):number|null{
 const line=(target.selection.match(/\(([^)]+)\)/)||[])[1]||'';
 const same=markets.filter(x=>x.market===target.market&&x.bookmaker===target.bookmaker&&((x.selection.match(/\(([^)]+)\)/)||[])[1]||'')===line&&x.odd>1);
 const sum=same.reduce((n,x)=>n+1/x.odd,0);
 return sum>0?(1/target.odd)/sum:null;
}
function fallbackPickList(fixtures:Fixture[]):Pick[]{
 const output:Pick[]=[];
 for(const f of fixtures){
  const rows=Object.entries(f.odds||{}).filter(([,odd])=>Number.isFinite(odd)&&odd>1).map(([label,odd])=>{
   const m=label.match(/^(.*?)\s+·\s+(.*?)\s+\[([^\]]+)\]$/);
   const parts=label.split(' · ');
   return {fixture:f,market:m?.[1]||parts[0]||'Piață',selection:m?.[2]||parts.slice(1).join(' · ')||'Selecție',bookmaker:m?.[3]||f.source,odd:Number(odd)};
  });
  const grouped=new Map<string,typeof rows>();
  for(const row of rows){const line=(row.selection.match(/\(([^)]+)\)/)||[])[1]||'';const key=row.market+'|'+row.bookmaker+'|'+line;grouped.set(key,[...(grouped.get(key)||[]),row]);}
  const withProb=rows.map(row=>{const line=(row.selection.match(/\(([^)]+)\)/)||[])[1]||'';const group=grouped.get(row.market+'|'+row.bookmaker+'|'+line)||[];const sum=group.reduce((n,x)=>n+1/x.odd,0);return {...row,probability:sum>0?(1/row.odd)/sum:null};});
  const best=withProb.sort((a,b)=>(b.probability??0)-(a.probability??0))[0];
  if(best)output.push({...best,id:fixtureKey(f)+'|'+best.market+'|'+best.selection+'|'+best.bookmaker});
 }
 return output.sort((a,b)=>(b.probability??0)-(a.probability??0));
}
function App(){
 const [page,setPage]=useState<Page>('azi'),[day,setDay]=useState(0),[fixtures,setFixtures]=useState<Fixture[]>([]),[loading,setLoading]=useState(false),[error,setError]=useState(''),[search,setSearch]=useState(''),[selected,setSelected]=useState<string|null>(null),[analysis,setAnalysis]=useState<MatchAnalysis|null>(null),[analysisLoading,setAnalysisLoading]=useState(false),[analysisError,setAnalysisError]=useState(''),[config,setConfig]=useState<Config>(readConfig),[saved,setSaved]=useState(false),[tests,setTests]=useState<Record<string,{busy:boolean;message:string;ok?:boolean}>>({});
 const [manualPicks,setManualPicks]=useState<Pick[]>(()=>readArray<Pick>('fp2_manual_picks')),[manualTickets,setManualTickets]=useState<SavedTicket[]>(()=>readArray<SavedTicket>('fp2_manual_tickets')),[generatedTickets,setGeneratedTickets]=useState<SavedTicket[]>(()=>readArray<SavedTicket>('fp2_generated_tickets'));
 const [ticketTab,setTicketTab]=useState<'manual'|'program'>('manual');
 const selectedFixture=fixtures.find(f=>fixtureKey(f)===selected)||null;
 const filteredAll=useMemo(()=>fixtures.filter(f=>(f.home+' '+f.away+' '+f.league).toLowerCase().includes(search.toLowerCase())),[fixtures,search]);
 const filteredDay=useMemo(()=>filteredAll.filter(f=>fixtureDate(f)===dayKey(day)),[filteredAll,day]);
 async function load(){
  setLoading(true);setError('');
  const cfg={apiFootball:config.sports,theRundown:config.rundown,footballData:config.footballData};
  const dates=[0,1,2].map(dayKey);
  const results=await Promise.allSettled(dates.map(date=>getFixtures(date,cfg)));
  const all:Fixture[]=[];const failures:string[]=[];
  results.forEach((r,i)=>{if(r.status==='fulfilled')all.push(...r.value);else failures.push(dates[i]+': '+(r.reason instanceof Error?r.reason.message:String(r.reason)));});
  const unique=Array.from(new Map(all.map(f=>[fixtureDate(f)+'|'+clean(f.home)+'|'+clean(f.away),f])).values()).sort((a,b)=>(a.date||'').localeCompare(b.date||'')||(a.kickoff||'').localeCompare(b.kickoff||''));
  setFixtures(unique);
  if(!unique.length&&failures.length)setError(failures.join(' | '));else if(!unique.length)setError('Nu au fost găsite meciuri. Verifică API-urile din Setări.');
  setLoading(false);
 }
 useEffect(()=>{void load();},[]);
 const saveConfig=()=>{localStorage.setItem('fp_api_config',JSON.stringify({apiFootball:config.sports,theRundown:config.rundown,footballData:config.footballData,telegramToken:config.telegramToken,telegramChat:config.telegramChat}));setSaved(true);setTimeout(()=>setSaved(false),2500);};
 const test=async(id:string)=>{setTests(p=>({...p,[id]:{busy:true,message:'Se verifică...'}}));try{
  if(id==='rundown'){if(!config.rundown.trim())throw new Error('Introdu cheia TheRundown V2.');const r=await fetch('https://therundown.io/api/v2/sports',{headers:{'X-TheRundown-Key':config.rundown.trim()}});const j=await r.json();if(!r.ok)throw new Error('HTTP '+r.status+' '+JSON.stringify(j));}
  if(id==='sports'){if(!config.sports.trim())throw new Error('Introdu cheia API-Sports.');const r=await fetch('https://v3.football.api-sports.io/status',{headers:{'x-apisports-key':config.sports.trim()}});const j=await r.json();if(!r.ok||j.errors&&Object.keys(j.errors).length)throw new Error('HTTP '+r.status+' '+JSON.stringify(j.errors||j));}
  if(id==='footballData'){if(!config.footballData.trim())throw new Error('Introdu tokenul Football-Data.org.');const r=await fetch('https://api.football-data.org/v4/competitions',{headers:{'X-Auth-Token':config.footballData.trim()}});const j=await r.json();if(!r.ok)throw new Error('HTTP '+r.status+' '+(j.message||JSON.stringify(j)));}
  if(id==='telegram'){if(!config.telegramToken.trim()||!config.telegramChat.trim())throw new Error('Completează tokenul botului și ID-ul conversației.');const a=await fetch('https://api.telegram.org/bot'+config.telegramToken.trim()+'/getMe');const aj=await a.json();if(!a.ok||!aj.ok)throw new Error(aj.description||'Token Telegram invalid.');const b=await fetch('https://api.telegram.org/bot'+config.telegramToken.trim()+'/getChat?chat_id='+encodeURIComponent(config.telegramChat.trim()));const bj=await b.json();if(!b.ok||!bj.ok)throw new Error(bj.description||'ID Telegram invalid sau botul nu are acces la conversație.');}
  setTests(p=>({...p,[id]:{busy:false,ok:true,message:'Conectare reușită. Răspuns valid de la furnizor.'}}));
 }catch(e){setTests(p=>({...p,[id]:{busy:false,ok:false,message:e instanceof Error?e.message:'Eroare de conexiune.'}}));}};
 const openAnalysis=async(f:Fixture)=>{setSelected(fixtureKey(f));setPage('analiza');setAnalysis(null);setAnalysisError('');setAnalysisLoading(true);try{const result=await getFixtureAnalysis(f,config.sports);setAnalysis(result);}catch(e){setAnalysisError(e instanceof Error?e.message:'Nu s-a putut încărca analiza.');}finally{setAnalysisLoading(false);}};
 const addManualPick=(market:MatchAnalysis['markets'][number])=>{if(!selectedFixture||!analysis)return;const probability=impliedProbability(market,analysis.markets);const question='Adaugi această cotă în BILETELE MELE?\n\n'+selectedFixture.home+' – '+selectedFixture.away+'\n'+market.market+' · '+market.selection+'\nCasă: '+market.bookmaker+'\nCotă reală: '+market.odd.toFixed(2)+'\nProbabilitate implicită din cotele pieței: '+pct(probability);if(!window.confirm(question))return;const item:Pick={id:fixtureKey(selectedFixture)+'|'+market.market+'|'+market.selection+'|'+market.bookmaker,fixture:selectedFixture,market:market.market,selection:market.selection,bookmaker:market.bookmaker,odd:market.odd,probability};setManualPicks(prev=>{const next=prev.some(x=>x.id===item.id)?prev:[...prev,item];localStorage.setItem('fp2_manual_picks',JSON.stringify(next));return next;});};
 const removeManualPick=(id:string)=>setManualPicks(prev=>{const next=prev.filter(x=>x.id!==id);localStorage.setItem('fp2_manual_picks',JSON.stringify(next));return next;});
 const saveManualTicket=()=>{if(!manualPicks.length){window.alert('Adaugă cel puțin o cotă în biletul tău.');return;}const next=[{id:String(Date.now()),createdAt:new Date().toISOString(),picks:manualPicks},...manualTickets];setManualTickets(next);localStorage.setItem('fp2_manual_tickets',JSON.stringify(next));setManualPicks([]);localStorage.setItem('fp2_manual_picks','[]');};
 const generateProgramTickets=()=>{
  // Selecția se face global, pe toate cele trei zile, nu pe ziua afișată în interfață.
  const allCandidates=fallbackPickList(fixtures)
   .filter(p=>p.probability!==null&&p.probability>0&&[0,1,2].some(n=>fixtureDate(p.fixture)===dayKey(n)))
   .sort((a,b)=>(b.probability??0)-(a.probability??0));
  if(allCandidates.length<3){window.alert('Nu există suficiente meciuri cu cote reale și probabilități calculabile în următoarele trei zile.');return;}
  const tickets:Pick[][]=[[],[],[]];
  const used=new Set<string>();
  // Fiecare bilet primește cele mai bune opțiuni disponibile din fiecare zi.
  for(let dayIndex=0;dayIndex<3;dayIndex++){
   const dayPicks=allCandidates.filter(p=>fixtureDate(p.fixture)===dayKey(dayIndex));
   for(let ticketIndex=0;ticketIndex<3;ticketIndex++){
    const pick=dayPicks.find(p=>!used.has(p.id));
    if(pick){tickets[ticketIndex].push(pick);used.add(pick.id);}
   }
  }
  // Completează fiecare bilet cu următoarele probabilități cele mai mari din întregul interval.
  for(let ticketIndex=0;ticketIndex<3;ticketIndex++){
   for(const pick of allCandidates){
    if(tickets[ticketIndex].length>=5)break;
    if(!used.has(pick.id)){tickets[ticketIndex].push(pick);used.add(pick.id);}
   }
  }
  const ready=tickets.filter(t=>t.length>0);
  if(ready.length<3){window.alert('Nu sunt suficiente selecții distincte pentru trei bilete. Au fost găsite '+allCandidates.length+' meciuri eligibile.');return;}
  const now=new Date().toISOString();
  const next=[...ready.map((picks,i)=>({id:'program-'+Date.now()+'-'+(i+1),createdAt:now,picks})),...generatedTickets];
  setGeneratedTickets(next);localStorage.setItem('fp2_generated_tickets',JSON.stringify(next));setTicketTab('program');setPage('bilete');
 };
 const tabs:[Page,string,any][]=[['azi','Acasă',Home],['meciuri','Meciuri',CalendarDays],['analiza','Analiză',TrendingUp],['bilete','Bilete',Ticket],['setari','API',Settings2]];
 const field=(id:keyof Config,label:string,placeholder:string)=><label className="api-field"><span>{label}</span><input value={config[id]} onChange={e=>setConfig(p=>({...p,[id]:e.target.value}))} placeholder={placeholder} type={id==='telegramToken'?'password':'text'} autoComplete="off"/>{id==='telegramToken'&&<small>Tokenul este păstrat local pe telefon.</small>}</label>;
 const testRow=(id:string)=><div className="api-test"><button onClick={()=>void test(id)} disabled={!!tests[id]?.busy}>{tests[id]?.busy?'Se testează…':'Testează conexiunea'}</button>{tests[id]&&<p className={tests[id].ok?'ok':'bad'}>{tests[id].ok?'✓ ':'! '}{tests[id].message}</p>}</div>;
 const matchList=(list:Fixture[])=>list.length?<div className="match-list">{list.map(f=><article className="bm-match" key={fixtureKey(f)}><div className="bm-match-time"><Clock3 size={13}/>{fixtureDate(f)} · {f.kickoff||'—'}<span>{f.status==='LIVE'?'LIVE':f.status==='FT'?'FINAL':'ÎN CURÂND'}</span></div><div className="bm-teams"><div><b>{f.home}</b><b>{f.away}</b></div><div className="bm-score"><b>{f.homeGoals??'–'}</b><b>{f.awayGoals??'–'}</b></div></div><div className="bm-match-bottom"><span>{f.league} · {Object.keys(f.odds||{}).length} cote</span><button className="bm-details" onClick={()=>void openAnalysis(f)}>Analizează <ChevronDown size={14}/></button></div></article>)}</div>:<div className="bm-state">Nu există meciuri în lista selectată.</div>;
 const ticketCard=(t:SavedTicket,program:boolean)=><div className="ticket-card" key={t.id}><div className="ticket-card-head"><div><b>{program?'Bilet generat de program':'Biletul meu'}</b><small>{new Date(t.createdAt).toLocaleString('ro-RO')}</small></div><div className="ticket-total"><b>{totalOdds(t.picks).toFixed(2)}</b><small>COTĂ TOTALĂ</small></div></div>{t.picks.map(p=><div className="pick-row" key={p.id}><div><b>{p.fixture.home} – {p.fixture.away}</b><small>{p.market} · {p.selection} · {p.bookmaker}</small></div><strong>{p.odd.toFixed(2)}</strong></div>)}</div>;
 return <div className="bm-app">
  <header className="bm-header"><div className="bm-brand"><div className="bm-logo"><Activity size={21}/></div><div><b>FOTBAL<span> PLUS 2</span></b><small>ANALIZĂ FOTBALISTICĂ</small></div></div><button className="bm-round" onClick={()=>setPage('setari')} aria-label="Setări API"><Settings2 size={19}/></button></header>
  <main className="bm-main">
   {page==='setari'?<section className="api-page"><div className="bm-kicker">CONECTEAZĂ FURNIZORII</div><h1>Setări API</h1><p className="api-intro">Introdu cheile și tokenurile. Apasă „Testează conexiunea” pentru fiecare serviciu, apoi salvează.</p>
    <div className="api-card"><div className="api-card-head"><span className="api-icon">R</span><div><b>TheRundown V2</b><small>Random / Rundown API · meciuri și cote</small></div></div>{field('rundown','Cheie API TheRundown','Introdu cheia TheRundown V2')}{testRow('rundown')}</div>
    <div className="api-card"><div className="api-card-head"><span className="api-icon">S</span><div><b>API-Sports / API-Football</b><small>Program, rezultate, statistici și cote</small></div></div>{field('sports','API key','Introdu cheia API-Sports')}{testRow('sports')}</div>
    <div className="api-card"><div className="api-card-head"><span className="api-icon">F</span><div><b>Football-Data.org</b><small>Meciuri și competiții</small></div></div>{field('footballData','X-Auth-Token','Introdu tokenul Football-Data.org')}{testRow('footballData')}</div>
    <div className="api-card"><div className="api-card-head"><span className="api-icon"><Send size={17}/></span><div><b>Telegram Bot</b><small>Verifică tokenul și ID-ul conversației</small></div></div>{field('telegramToken','Telegram Bot Token','123456:ABC…')}{field('telegramChat','Telegram Chat ID','Introdu ID-ul Telegram')}{testRow('telegram')}</div>
    <button className="bm-save api-save" onClick={saveConfig}>Salvează toate setările</button>{saved&&<p className="save-ok"><CheckCircle2 size={16}/> Setările au fost salvate pe dispozitiv.</p>}
    <button className="api-load" onClick={()=>{saveConfig();setPage('azi');void load();}}>Salvează și încarcă meciurile</button>
   </section>:page==='bilete'?<section className="tickets-page"><div className="bm-kicker">BILETE ȘI SELECȚII</div><h1>Biletele mele și cele generate</h1><div className="ticket-switch"><button className={ticketTab==='manual'?'active':''} onClick={()=>setTicketTab('manual')}>BILETELE MELE</button><button className={ticketTab==='program'?'active':''} onClick={()=>setTicketTab('program')}>GENERATE DE PROGRAM</button></div>
    {ticketTab==='manual'?<><div className="ticket-section"><div className="ticket-section-head"><h2>Bilet în lucru</h2><span>{manualPicks.length} selecții</span></div>{manualPicks.length?manualPicks.map(p=><div className="pick-row draft-pick" key={p.id}><div><b>{p.fixture.home} – {p.fixture.away}</b><small>{p.market} · {p.selection} · {p.bookmaker} · șansă {pct(p.probability)}</small></div><strong>{p.odd.toFixed(2)}</strong><button onClick={()=>removeManualPick(p.id)} aria-label="Șterge selecția"><X size={16}/></button></div>):<p className="ticket-empty">Nu ai adăugat selecții. Intră la Analiză, deschide un meci și apasă pe cota dorită.</p>}{manualPicks.length>0&&<><div className="ticket-summary">Cotă totală: <b>{totalOdds(manualPicks).toFixed(2)}</b></div><button className="api-load" onClick={saveManualTicket}>Salvează biletul meu</button></>}</div><div className="ticket-section"><div className="ticket-section-head"><h2>Biletele mele salvate</h2><span>{manualTickets.length}</span></div>{manualTickets.length?manualTickets.map(t=>ticketCard(t,false)):<p className="ticket-empty">Nu ai salvat încă niciun bilet personal.</p>}</div></>:<div className="ticket-section"><div className="ticket-section-head"><h2>Bilete generate de program</h2><span>{generatedTickets.length}</span></div><button className="api-load" onClick={generateProgramTickets}>Generează două bilete noi</button>{generatedTickets.length?generatedTickets.map(t=>ticketCard(t,true)):<p className="ticket-empty">Programul nu a generat încă bilete. Apasă butonul de mai sus.</p>}</div>}
   </section>:page==='analiza'?<section><div className="bm-kicker">ANALIZĂ STATISTICĂ</div><h1>{selectedFixture?'Analiza meciului':'Toate meciurile disponibile'}</h1>{selectedFixture?<><button className="back-button" onClick={()=>{setSelected(null);setAnalysis(null);setAnalysisError('');}}><ArrowLeft size={15}/> Înapoi la toate meciurile</button><div className="analysis-match"><b>{selectedFixture.home} – {selectedFixture.away}</b><small>{selectedFixture.league} · {fixtureDate(selectedFixture)} · {selectedFixture.kickoff||'Oră neprecizată'}</small></div>{analysisLoading?<div className="bm-state">Se încarcă toate piețele și cotele reale...</div>:analysisError?<div className="bm-state"><AlertCircle size={20}/>{analysisError}</div>:analysis?<><div className="market-note">Cotele sunt preluate de la casele de pariuri. Probabilitatea este implicită, calculată din cotele tuturor rezultatelor aceleiași piețe și ajustată la 100%.</div><div className="ticket-section"><div className="ticket-section-head"><h2>Toate piețele și cotele disponibile</h2><span>{analysis.markets.length} cote</span></div>{analysis.markets.length?analysis.markets.map((m,i)=>{const p=impliedProbability(m,analysis.markets);return <button className="market-row" key={m.bookmaker+'|'+m.market+'|'+m.selection+'|'+i} onClick={()=>addManualPick(m)}><span className="market-label"><b>{m.market}</b><small>{m.selection} · {m.bookmaker}</small></span><span className="market-prob"><b>{pct(p)}</b><small>șansă implicită</small></span><strong className="market-odd">{m.odd.toFixed(2)}</strong><Plus size={16}/></button>}):<p className="ticket-empty">Furnizorii nu au returnat cote pentru acest meci.</p>}</div>{analysis.warnings.map((w,i)=><p className="analysis-warning" key={i}>{w}</p>)}</>:null}</>:<><p className="api-intro">Aici sunt toate meciurile încărcate pentru astăzi, mâine și poimâine. Deschide un meci pentru a vedea fiecare piață și fiecare cotă disponibilă.</p><label className="bm-search"><Search size={17}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Caută echipă sau competiție"/></label>{loading?<div className="bm-state">Se încarcă meciurile...</div>:error?<div className="bm-state"><AlertCircle size={22}/>{error}<button onClick={()=>void load()}>Reîncarcă</button></div>:matchList(filteredAll)}</>}</section>:<>
    <section className="bm-welcome"><div><div className="bm-kicker">{page==='azi'?'CENTRUL TĂU DE ANALIZĂ':'PROGRAMUL MECIURILOR'}</div><h1>{page==='azi'?'Fotbal, pe înțelesul datelor.':'Meciurile următoare.'}</h1><p>Statistici, cote reale și perspective pentru meciurile următoare.</p></div><div className="bm-ball">⚽</div></section>
    <div className="bm-days">{[0,1,2].map(n=><button key={n} className={day===n?'active':''} onClick={()=>setDay(n)}><span>{dayLabel(n)}</span><b>{dayKey(n).slice(8,10)}.{dayKey(n).slice(5,7)}</b></button>)}</div>
    <div className="bm-section-head"><div><span className="bm-kicker">{page==='azi'?'PROGRAMUL ZILEI':'TOATE COMPETIȚIILE'}</span><h2>{dayLabel(day)} <small>· {filteredDay.length} meciuri</small></h2></div><button className="bm-refresh" onClick={()=>void load()} disabled={loading}><RefreshCw size={16}/></button></div>
    <label className="bm-search"><Search size={17}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Caută echipă sau competiție"/></label>
    {loading&&<div className="bm-state"><div className="bm-loader"/>Se încarcă meciurile...</div>}
    {!loading&&error&&<div className="bm-state"><AlertCircle size={25}/><b>{error}</b><span>Deschide API din bara de jos și verifică furnizorii.</span><button onClick={()=>setPage('setari')}>Deschide setări API</button></div>}
    {!loading&&!error&&matchList(filteredDay)}
   </>}
  </main>
  <nav className="bm-nav" aria-label="Navigare principală">{tabs.map(([id,label,Icon])=><button type="button" key={id} aria-label={label} aria-current={page===id?'page':undefined} onClick={()=>{setPage(id);setSearch('');window.scrollTo({top:0,behavior:'smooth'});}} className={page===id?'active':''}><Icon size={19}/><span>{label}</span></button>)}</nav>
 </div>;
}
export default App;
