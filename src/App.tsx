import { useMemo, useState } from "react";
import { Activity, CalendarDays, ChevronDown, ChevronLeft, ChevronRight, CircleDot, Clock3, Filter, Goal, Home, ListChecks, RefreshCw, Search, Shield, Sparkles, Trophy, Zap } from "lucide-react";
import { getUpcomingFixtures } from "./engines/sofascore";
import type { Fixture } from "./engines/types";

type Screen = "Scoruri" | "Meciuri" | "Motoare" | "Bilete";
const tabs: Screen[] = ["Scoruri", "Meciuri", "Motoare", "Bilete"];
const dayLabel = (d: Date) => d.toLocaleDateString("ro-RO", { weekday:"short", day:"2-digit", month:"short" });
export default function App() {
 const [screen,setScreen]=useState<Screen>("Scoruri");
 const [fixtures,setFixtures]=useState<Fixture[]>([]);
 const [busy,setBusy]=useState(false);
 const [notice,setNotice]=useState("Datele se încarcă numai la cerere.");
 const [day,setDay]=useState(0);
 const days=useMemo(()=>[0,1,2].map(n=>{const d=new Date();d.setDate(d.getDate()+n);return d}),[]);
 const visible=fixtures.filter(f=>new Date(f.timestamp*1000).toDateString()===days[day].toDateString());
 async function refresh(){setBusy(true);setNotice("Se verifică programul disponibil…");try{const rows=await getUpcomingFixtures();setFixtures(rows);setNotice(rows.length? "Program actualizat din sursa de scoruri.":"Sursa nu a returnat meciuri.");}catch(e){setNotice(e instanceof Error?e.message:"Sursa nu este disponibilă acum.");}finally{setBusy(false);}}
 return <div className="shell">
  <header className="topbar"><div className="brandmark"><div className="brandball">B<span>2</span></div><div><b>BIMOTOR <strong>FOTBAL</strong></b><small>SCORURI • DATE • ANALIZĂ</small></div></div><button className="round" onClick={refresh} disabled={busy} aria-label="Actualizează"><RefreshCw size={18}/></button></header>
  <div className="sportstrip"><span className="sportactive"><Goal size={16}/> FOTBAL</span><span>ROMÂNIA</span><span>INTERNAȚIONAL</span><span className="stripright"><CircleDot size={8}/> DATE REALE</span></div>
  <main>
   <div className="headline"><div><div className="kicker">CENTRU DE MECIURI</div><h1>{screen==="Scoruri"?"Fotbal, pe scurt.":screen}</h1></div><div className="datechip"><CalendarDays size={15}/>{dayLabel(new Date())}</div></div>
   {screen==="Scoruri"||screen==="Meciuri" ? <>
    <div className="date-tabs">{days.map((d,i)=><button key={i} className={day===i?"daychosen":""} onClick={()=>setDay(i)}>{i===0?"AZI":i===1?"MÂINE":"POIMÂINE"}<small>{d.toLocaleDateString("ro-RO",{day:"2-digit",month:"2-digit"})}</small></button>)}</div>
    <div className="sectionline"><div><b>{screen==="Scoruri"?"PROGRAMUL MECIURILOR":"TOATE MECIURILE"}</b><small>{visible.length} meciuri în ziua selectată</small></div><button className="filter" onClick={refresh}><RefreshCw size={15}/>{busy?"Se încarcă":"Actualizează"}</button></div>
    {visible.length? <div className="matchlist">{visible.map(f=><article className="fixture" key={f.id}><div className="league"><Trophy size={12}/>{f.tournament}</div><div className="fixturebody"><div className="team"><span className="crest">{f.home.slice(0,1)}</span><b>{f.home}</b></div><div className="kickoff"><strong>{new Date(f.timestamp*1000).toLocaleTimeString("ro-RO",{hour:"2-digit",minute:"2-digit"})}</strong><small>{f.status}</small></div><div className="team away"><b>{f.away}</b><span className="crest">{f.away.slice(0,1)}</span></div></div><div className="fixturefoot"><span>Analiză disponibilă după validarea statisticilor</span><ChevronRight size={16}/></div></article>)}</div>:<div className="emptycard"><div className="emptyicon"><CalendarDays/></div><b>{fixtures.length?"Nu sunt meciuri în ziua aleasă":"Nu ai încărcat programul"}</b><p>{notice}</p><button className="greenbtn" onClick={refresh} disabled={busy}><RefreshCw size={16}/>{busy?"Se verifică…":"Încarcă programul"}</button></div>}
   </>:null}
   {screen==="Motoare"&&<><div className="sectionline"><div><b>DOUĂ MOTOARE INDEPENDENTE</b><small>Rezultatele vor fi afișate separat</small></div><Zap size={19}/></div><div className="motorcard"><div className="motoricon sofa"><Activity/></div><div className="motorcopy"><span>MOTOR 01</span><h2>SofaScore</h2><p>Scoruri, program și statistici disponibile prin surse autorizate. Widgeturile oficiale SofaScore sunt gratuite pentru încorporare.</p><b className="pending">Conectare date în curs de configurare</b></div></div><div className="motorcard"><div className="motoricon own"><Sparkles/></div><div className="motorcopy"><span>MOTOR 02</span><h2>Motor statistic propriu</h2><p>Calcule independente pe baza rezultatelor istorice verificate. Fără cote sau probabilități inventate.</p><b className="pending">Necesită set de date istoric validat</b></div></div><div className="noticebox"><Shield size={17}/><span>Nu afișăm predicții până când sursele și calculele nu pot fi verificate.</span></div></>}
   {screen==="Bilete"&&<><div className="sectionline"><div><b>BILETE BIMOTOR</b><small>Două variante de la fiecare motor</small></div><ListChecks size={19}/></div><div className="emptycard"><div className="emptyicon"><Trophy/></div><b>Generatorul nu are încă date suficiente</b><p>Biletele vor fi construite numai după ce ambele motoare au analiză validată pe istoricul disponibil.</p></div></>}
   <div className="sourcefoot">{notice}</div>
  </main>
  <nav className="bottomnav">{tabs.map((t,i)=><button key={t} className={screen===t?"navselected":""} onClick={()=>setScreen(t)}>{i===0?<Home/>:i===1?<CalendarDays/>:i===2?<Activity/>:<ListChecks/>}<span>{t}</span></button>)}</nav>
 </div>;
}