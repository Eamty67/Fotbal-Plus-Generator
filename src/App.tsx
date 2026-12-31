import {useEffect,useMemo,useState} from 'react';
import {Activity,CalendarDays,ChevronRight,Clock3,Filter,Home,Layers3,RefreshCw,Search,Settings2,SlidersHorizontal,Star,Ticket,TrendingUp,Trophy} from 'lucide-react';
import {getFixtures,type Fixture} from './api';

type Page='azi'|'meciuri'|'ponturi'|'bilete'|'profil';
const dayKey=(offset:number)=>{const d=new Date();d.setDate(d.getDate()+offset);return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')};
const dayLabel=(offset:number)=>offset===0?'Astăzi':offset===1?'Mâine':'Poimâine';
const time=(f:Fixture)=>f.kickoff||'—';
const pct=(odd:number)=>odd>1?Math.round(100/odd):0;
function App(){
 const [page,setPage]=useState<Page>('azi'),[day,setDay]=useState(0),[fixtures,setFixtures]=useState<Fixture[]>([]),[loading,setLoading]=useState(false),[error,setError]=useState(''),[search,setSearch]=useState(''),[selected,setSelected]=useState<number|null>(null),[configOpen,setConfigOpen]=useState(false),[apiKey,setApiKey]=useState(()=>localStorage.getItem('fp_api_config')||'');
 const load=async()=>{setLoading(true);setError('');try{const cfg=JSON.parse(apiKey||'{}');const data=await getFixtures(dayKey(day),cfg);setFixtures(data);if(!data.length)setError('Nu sunt meciuri disponibile pentru această zi.');}catch(e){setError(e instanceof Error?e.message:'Nu s-au putut încărca meciurile.');}finally{setLoading(false)}};
 useEffect(()=>{void load()},[day]);
 const filtered=useMemo(()=>fixtures.filter(f=>(f.home+' '+f.away+' '+f.league).toLowerCase().includes(search.toLowerCase())),[fixtures,search]);
 const leagues=[...new Set(filtered.map(f=>f.league))];
 const save=()=>{localStorage.setItem('fp_api_config',apiKey);setConfigOpen(false);void load()};
 const tabs:[Page,string,any][]=[['azi','Acasă',Home],['meciuri','Meciuri',CalendarDays],['ponturi','Analiză',TrendingUp],['bilete','Biletele mele',Ticket],['profil','Profil',Settings2]];
 return <div className="bm-app">
  <header className="bm-header"><div className="bm-brand"><div className="bm-logo"><Activity size={21}/></div><div><b>BET<span>INSIGHT</span></b><small>ANALIZĂ FOTBALISTICĂ</small></div></div><button className="bm-round" onClick={()=>setConfigOpen(v=>!v)} aria-label="Configurare"><Settings2 size={19}/></button></header>
  <main className="bm-main">
   <section className="bm-welcome"><div><div className="bm-kicker">CENTRUL TĂU DE ANALIZĂ</div><h1>Fotbal, pe înțelesul<br/>datelor.</h1><p>Statistici, cote și perspective pentru meciurile următoare.</p></div><div className="bm-ball">⚽</div></section>
   <div className="bm-days">{[0,1,2].map(n=><button key={n} className={day===n?'active':''} onClick={()=>setDay(n)}><span>{dayLabel(n)}</span><b>{dayKey(n).slice(8,10)}.{dayKey(n).slice(5,7)}</b></button>)}</div>
   <div className="bm-section-head"><div><span className="bm-kicker">PROGRAMUL ZILEI</span><h2>{dayLabel(day)} <small>· {filtered.length} meciuri</small></h2></div><button className="bm-refresh" onClick={()=>void load()} disabled={loading}><RefreshCw size={16} className={loading?'spin':''}/></button></div>
   <label className="bm-search"><Search size={17}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Caută echipă sau competiție"/></label>
   {loading&&<div className="bm-state"><div className="bm-loader"/>Se încarcă meciurile...</div>}
   {!loading&&error&&<div className="bm-state"><CalendarDays size={25}/><b>{error}</b><span>Verifică setările furnizorului de date și conexiunea.</span><button onClick={()=>setConfigOpen(true)}>Configurează datele</button></div>}
   {!loading&&!error&&leagues.map(league=><section className="bm-league" key={league}><div className="bm-league-title"><span className="bm-flag">◉</span><b>{league}</b><span>{filtered.filter(f=>f.league===league).length} meciuri</span></div>
    {filtered.filter(f=>f.league===league).map(f=><article className={'bm-match '+(selected===f.id?'expanded':'')} key={f.id} onClick={()=>setSelected(selected===f.id?null:f.id)}>
      <div className="bm-match-time"><Clock3 size={13}/>{time(f)}<span className={f.status==='LIVE'?'live':''}>{f.status==='LIVE'?'LIVE':f.status==='FT'?'FINAL':'ÎN CURÂND'}</span></div>
      <div className="bm-teams"><div><b>{f.home}</b><b>{f.away}</b></div><div className="bm-score"><b>{f.homeGoals??'–'}</b><b>{f.awayGoals??'–'}</b></div></div>
      <div className="bm-match-bottom"><span>{f.country||'Competiție'}</span><span className="bm-details">Analizează <ChevronRight size={14}/></span></div>
      {selected===f.id&&<div className="bm-expanded"><div className="bm-expanded-title">COTE DISPONIBILE <small>{f.source}</small></div>{Object.entries(f.odds||{}).slice(0,8).map(([name,odd])=><div className="bm-odd" key={name}><span>{name}</span><b>{Number(odd).toFixed(2)}</b><small>{pct(Number(odd))}% implicit</small></div>)}{!Object.keys(f.odds||{}).length&&<p>Cotele nu sunt furnizate pentru acest meci. Nu afișăm cote estimate ca fiind reale.</p>}</div>}
    </article>)}
   </section>)}
   {!loading&&!error&&!filtered.length&&<div className="bm-state">Nu am găsit meciuri pentru căutarea introdusă.</div>}
   <section className="bm-promo"><div><span className="bm-kicker">PERSPECTIVĂ STATISTICĂ</span><h3>Decizii bazate pe date,<br/>nu pe presupuneri.</h3><p>Compară forma echipelor și piețele disponibile.</p></div><div className="bm-promo-icon"><TrendingUp size={31}/></div></section>
  </main>
  <nav className="bm-nav">{tabs.map(([id,label,Icon])=><button key={id} onClick={()=>setPage(id)} className={page===id?'active':''}><Icon size={19}/><span>{label}</span></button>)}</nav>
  {configOpen&&<div className="bm-overlay" onClick={()=>setConfigOpen(false)}><div className="bm-modal" onClick={e=>e.stopPropagation()}><div className="bm-modal-head"><h3>Configurare date</h3><button onClick={()=>setConfigOpen(false)}>×</button></div><p>Cheile API sunt păstrate local pe dispozitiv.</p><label>Configurare API (JSON)<textarea value={apiKey} onChange={e=>setApiKey(e.target.value)} placeholder='{"apiFootball":"cheia-ta"}'/></label><button className="bm-save" onClick={save}>Salvează configurarea</button></div></div>}
 </div>
}
export default App;
