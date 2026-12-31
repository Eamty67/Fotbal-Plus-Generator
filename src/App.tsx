import { useState } from "react";
import { Activity, CalendarDays, ChartNoAxesCombined, CircleHelp, RefreshCw, Ticket, Trophy } from "lucide-react";
import { getUpcomingFixtures } from "./engines/sofascore";
import { analyzeWithOwnEngine } from "./engines/propriu";
import type { Fixture } from "./engines/types";
type Tab = "Acasă" | "Meciuri" | "Motoare" | "Bilete";
export default function App() {
 const [tab,setTab]=useState<Tab>("Acasă");
 const [fixtures,setFixtures]=useState<Fixture[]>([]);
 const [busy,setBusy]=useState(false);
 const [message,setMessage]=useState("Apasă «Descarcă meciurile» pentru date reale.");
 const [loaded,setLoaded]=useState(false);
 async function load(){setBusy(true);setMessage("Se descarcă programul din SofaScore…");try{const data=await getUpcomingFixtures();setFixtures(data);setLoaded(true);setMessage(data.length? `Au fost preluate ${data.length} meciuri reale pentru următoarele 3 zile.`:"Sursa nu a returnat meciuri pentru următoarele 3 zile.");}catch(e){setMessage(e instanceof Error?e.message:"Eroare la conectarea SofaScore.");}finally{setBusy(false);}}
 const own=analyzeWithOwnEngine(fixtures);
 return <div className="app"><header><div className="brand"><div className="ball">⚽</div><div><b>FOTBAL PLUS</b><small>ANALIZĂ • STATISTICĂ • PROBABILITĂȚI</small></div></div><span className="live"><i/> MOTOR NOU</span></header>
 <main><section className="hero"><div className="eyebrow">PLATFORMĂ RECONSTRUITĂ DE LA ZERO</div><h1>Analiză fotbalistică<br/><em>pe date reale.</em></h1><p>Două motoare independente. Fără cote inventate și fără probabilități fabricate.</p><button className="primary" onClick={load} disabled={busy}><RefreshCw size={17} className={busy?"spin":""}/>{busy?"Se încarcă…":"Descarcă meciurile"}</button><div className="status">{message}</div></section>
 <div className="stats"><article><CalendarDays/><strong>{fixtures.length}</strong><span>Meciuri preluate</span></article><article><Activity/><strong>2</strong><span>Motoare separate</span></article><article><Trophy/><strong>90 zile</strong><span>Istoric de calibrare</span></article></div>
 <section className="panel"><div className="panelhead"><div><small>DATE ȘI ANALIZĂ</small><h2>{tab==="Acasă"?"Centrul de comandă":tab}</h2></div><span className="tag">LIVE DATA</span></div>
 {tab==="Meciuri" ? <div className="matches">{fixtures.length?fixtures.map(f=><div className="match" key={f.id}><div><b>{f.home} — {f.away}</b><small>{f.tournament}</small></div><time>{new Date(f.timestamp*1000).toLocaleString("ro-RO",{day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit"})}</time></div>):<p className="empty">Nu există meciuri încărcate. Descarcă programul.</p>}</div> :
 tab==="Motoare" ? <div className="enginegrid"><div className="engine"><span className="number">01</span><h3>SofaScore</h3><p>Program și date preluate direct din sursa externă.</p><b>{loaded?"Conectare testată":"În așteptarea datelor"}</b></div><div className="engine"><span className="number">02</span><h3>Motor propriu</h3><p>Analiză statistică independentă, cu reguli explicabile.</p><b>{own.length? "Așteaptă istoricul verificat":"Pregătit"}</b></div></div> :
 tab==="Bilete" ? <div className="empty"><Ticket size={28}/><b>Generatorul de bilete se activează după validarea datelor.</b><p>Nu vom genera selecții fără probabilități calculate pe date reale.</p></div> :
 <div className="quick"><div><ChartNoAxesCombined/><b>Analiză independentă</b><span>SofaScore + motor statistic propriu</span></div><div><CircleHelp/><b>Transparență</b><span>Fiecare rezultat va indica sursa și calitatea datelor.</span></div></div>}
 </section></main>
 <nav>{(["Acasă","Meciuri","Motoare","Bilete"] as Tab[]).map((t,i)=><button key={t} className={tab===t?"selected":""} onClick={()=>setTab(t)}>{[<Activity/>,<CalendarDays/>,<ChartNoAxesCombined/>,<Ticket/>][i]}<span>{t}</span></button>)}</nav></div>;
}
