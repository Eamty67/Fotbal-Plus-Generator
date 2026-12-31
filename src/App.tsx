import { useMemo, useState } from "react";
import { Activity, CalendarDays, ChevronRight, CircleDot, Goal, Home, ListChecks, RefreshCw, Settings, Shield, Sparkles, Trophy, Zap, CheckCircle2, XCircle, Clock3, Save, KeyRound } from "lucide-react";
import { getUpcomingFixtures } from "./engines/sofascore";
import type { Fixture } from "./engines/types";

type Screen = "Scoruri" | "Meciuri" | "Motoare" | "Bilete" | "API-uri";
type ApiConfig = { apiFootball:string; footballData:string; rundown:string };
type TicketStatus = "Așteaptă" | "Câștigat" | "Pierdut";
const tabs: Screen[] = ["Scoruri", "Meciuri", "Motoare", "Bilete"];
const dayLabel = (d: Date) => d.toLocaleDateString("ro-RO", { weekday:"short", day:"2-digit", month:"short" });
const readConfig = ():ApiConfig => { try { return JSON.parse(localStorage.getItem("bimotor_api_config")||"{}") as ApiConfig; } catch { return {apiFootball:"",footballData:"",rundown:""}; } };
export default function App() {
 const [screen,setScreen]=useState<Screen>("Scoruri");
 const [fixtures,setFixtures]=useState<Fixture[]>([]);
 const [busy,setBusy]=useState(false);
 const [notice,setNotice]=useState("Datele se încarcă numai la cerere.");
 const [day,setDay]=useState(0);
 const [apis,setApis]=useState<ApiConfig>(readConfig);
 const [apiMessage,setApiMessage]=useState("");
 const [ticketStatus,setTicketStatus]=useState<TicketStatus>(()=> (localStorage.getItem("bimotor_ticket_status") as TicketStatus)||"Așteaptă");
 const [testing,setTesting]=useState("");
 const days=useMemo(()=>[0,1,2].map(n=>{const d=new Date();d.setDate(d.getDate()+n);return d}),[]);
 const visible=fixtures.filter(f=>new Date(f.timestamp*1000).toDateString()===days[day].toDateString());
 function saveApis(){localStorage.setItem("bimotor_api_config",JSON.stringify(apis));setApiMessage("Cheile au fost salvate pe acest dispozitiv.");}
 async function testApi(provider:"apiFootball"|"footballData"|"rundown"){
   const key=apis[provider].trim(); if(!key){setApiMessage("Introdu cheia API înainte de test.");return;}
   setTesting(provider);setApiMessage("Se verifică conexiunea…");
   try{
    if(provider==="apiFootball"){
      const r=await fetch("https://v3.football.api-sports.io/status",{headers:{"x-apisports-key":key}});
      if(!r.ok) throw new Error("HTTP "+r.status);
      const j=await r.json(); if(j.errors && Object.keys(j.errors).length) throw new Error(JSON.stringify(j.errors));
      setApiMessage("API-Football: conexiune validă.");
    } else if(provider==="footballData"){
      const r=await fetch("https://api.football-data.org/v4/competitions/PL",{headers:{"X-Auth-Token":key}});
      if(!r.ok) throw new Error("HTTP "+r.status);
      await r.json();setApiMessage("Football-Data.org: conexiune validă.");
    } else { setApiMessage("Cheia TheRundown a fost salvată. Testarea automată necesită endpoint-ul exact al planului API folosit; nu declarăm conexiunea validă fără verificare."); }
   }catch(e){setApiMessage((provider==="apiFootball"?"API-Football":provider==="footballData"?"Football-Data.org":"TheRundown")+" — "+(e instanceof Error?e.message:"eroare de conexiune"));}
   finally{setTesting("");}
 }
 function changeStatus(s:TicketStatus){setTicketStatus(s);localStorage.setItem("bimotor_ticket_status",s);}
 async function refresh(){setBusy(true);setNotice("Se verifică sursele de program…");try{const rows=await getUpcomingFixtures();setFixtures(rows);setNotice(rows.length?"Program actualizat.":"Sursa nu a returnat meciuri.");}catch(e){setNotice(e instanceof Error?e.message:"Sursa nu este disponibilă acum.");}finally{setBusy(false);}}
 return <div className="shell">
  <header className="topbar"><div className="brandmark"><img className="brandlogo" src="/bmotor-plus.svg" alt="B Motor Plus"/><div><b>B <strong>MOTOR PLUS</strong></b><small>SCORURI • DATE • ANALIZĂ</small></div></div><button className="round" onClick={()=>setScreen("API-uri")} aria-label="Configurare API"><Settings size={18}/></button></header>
  <div className="sportstrip"><span className="sportactive"><Goal size={16}/> FOTBAL</span><span>ROMÂNIA</span><span>INTERNAȚIONAL</span><span className="stripright"><CircleDot size={8}/> DATE REALE</span></div>
  <main>
   <div className="headline"><div><div className="kicker">CENTRU DE MECIURI</div><h1>{screen==="Scoruri"?"Fotbal, pe scurt.":screen}</h1></div><div className="datechip"><CalendarDays size={15}/>{dayLabel(new Date())}</div></div>
   {screen==="API-uri"&&<><div className="sectionline"><div><b>CONFIGURARE SURSE API</b><small>Cheile rămân salvate local pe telefon</small></div><KeyRound size={18}/></div>
    <div className="apiform">
     <label>API-Football <small>Cheie API (x-apisports-key)</small><input type="password" value={apis.apiFootball} onChange={e=>setApis({...apis,apiFootball:e.target.value})} placeholder="Introdu cheia API-Football"/></label><button className="testbtn" onClick={()=>testApi("apiFootball")} disabled={!!testing}>{testing==="apiFootball"?"Se testează…":"Testează API-Football"}</button>
     <label>Football-Data.org <small>Token X-Auth-Token</small><input type="password" value={apis.footballData} onChange={e=>setApis({...apis,footballData:e.target.value})} placeholder="Introdu tokenul Football-Data.org"/></label><button className="testbtn" onClick={()=>testApi("footballData")} disabled={!!testing}>{testing==="footballData"?"Se testează…":"Testează Football-Data.org"}</button>
     <label>TheRundown V2 <small>Cheie API</small><input type="password" value={apis.rundown} onChange={e=>setApis({...apis,rundown:e.target.value})} placeholder="Introdu cheia TheRundown V2"/></label><button className="testbtn" onClick={()=>testApi("rundown")} disabled={!!testing}>{testing==="rundown"?"Se testează…":"Verifică setarea TheRundown"}</button>
     <button className="greenbtn savebtn" onClick={saveApis}><Save size={16}/>Salvează cheile</button>{apiMessage&&<p className="apimessage">{apiMessage}</p>}
    </div><div className="noticebox"><Shield size={17}/><span>Cheile sunt păstrate în memoria locală a aplicației. Nu le publica în GitHub și nu le trimite altor persoane.</span></div>
   </>}
   {(screen==="Scoruri"||screen==="Meciuri") ? <>
    <div className="date-tabs">{days.map((d,i)=><button key={i} className={day===i?"daychosen":""} onClick={()=>setDay(i)}>{i===0?"AZI":i===1?"MÂINE":"POIMÂINE"}<small>{d.toLocaleDateString("ro-RO",{day:"2-digit",month:"2-digit"})}</small></button>)}</div>
    <div className="sectionline"><div><b>{screen==="Scoruri"?"PROGRAMUL MECIURILOR":"TOATE MECIURILE"}</b><small>{visible.length} meciuri în ziua selectată</small></div><button className="filter" onClick={refresh}><RefreshCw size={15}/>{busy?"Se încarcă":"Actualizează"}</button></div>
    {visible.length? <div className="matchlist">{visible.map(f=><article className="fixture" key={f.id}><div className="league"><Trophy size={12}/>{f.tournament}</div><div className="fixturebody"><div className="team"><span className="crest">{f.home.slice(0,1)}</span><b>{f.home}</b></div><div className="kickoff"><strong>{new Date(f.timestamp*1000).toLocaleTimeString("ro-RO",{hour:"2-digit",minute:"2-digit"})}</strong><small>{f.status}</small></div><div className="team away"><b>{f.away}</b><span className="crest">{f.away.slice(0,1)}</span></div></div><div className="fixturefoot"><span>Analiză disponibilă după validarea statisticilor</span><ChevronRight size={16}/></div></article>)}</div>:<div className="emptycard"><div className="emptyicon"><CalendarDays/></div><b>{fixtures.length?"Nu sunt meciuri în ziua aleasă":"Nu ai încărcat programul"}</b><p>{notice}</p><button className="greenbtn" onClick={refresh} disabled={busy}><RefreshCw size={16}/>{busy?"Se verifică…":"Încarcă programul"}</button></div>}
   </>:null}
   {screen==="Motoare"&&<><div className="sectionline"><div><b>DOUĂ MOTOARE INDEPENDENTE</b><small>Rezultatele vor fi afișate separat</small></div><Zap size={19}/></div><div className="motorcard"><div className="motoricon sofa"><Activity/></div><div className="motorcopy"><span>MOTOR 01</span><h2>SofaScore</h2><p>Programul SofaScore poate refuza accesul direct (HTTP 403). Folosește sursele API configurate pentru datele meciurilor.</p><b className="pending">Sursă directă indisponibilă dacă răspunde 403</b></div></div><div className="motorcard"><div className="motoricon own"><Sparkles/></div><div className="motorcopy"><span>MOTOR 02</span><h2>Motor statistic propriu</h2><p>Calcule independente numai după încărcarea istoricului real printr-o sursă API validă.</p><b className="pending">Așteaptă date API și istoric verificat</b></div></div><button className="greenbtn" onClick={()=>setScreen("API-uri")}><Settings size={16}/>Configurează API-urile</button><div className="noticebox"><Shield size={17}/><span>Fără date API verificate, motoarele nu generează predicții sau cote inventate.</span></div></>}
   {screen==="Bilete"&&<><div className="sectionline"><div><b>BILETE B MOTOR PLUS</b><small>Două variante de la fiecare motor</small></div><ListChecks size={19}/></div><div className="ticketcard"><div className="tickethead"><b>STATUT BILET</b><span className={"statuspill "+(ticketStatus==="Câștigat"?"won":ticketStatus==="Pierdut"?"lost":"waiting")}>{ticketStatus}</span></div><div className="statusbuttons"><button className="status-wait" onClick={()=>changeStatus("Așteaptă")}><Clock3 size={15}/>În așteptare</button><button className="status-win" onClick={()=>changeStatus("Câștigat")}><CheckCircle2 size={15}/>Câștigat</button><button className="status-loss" onClick={()=>changeStatus("Pierdut")}><XCircle size={15}/>Pierdut</button></div><small className="ticketnote">Statutul selectat se păstrează pe telefon.</small></div><div className="emptycard"><div className="emptyicon"><Trophy/></div><b>Nu există încă bilete generate</b><p>Generatorul pornește numai după conectarea și verificarea surselor API și încărcarea datelor istorice necesare.</p><button className="greenbtn" onClick={()=>setScreen("API-uri")}><Settings size={16}/>Configurează API-urile</button></div></>}
   <div className="sourcefoot">{notice}</div>
  </main>
  <nav className="bottomnav">{tabs.map((t,i)=><button key={t} className={screen===t?"navselected":""} onClick={()=>setScreen(t)}>{i===0?<Home/>:i===1?<CalendarDays/>:i===2?<Activity/>:<ListChecks/>}<span>{t}</span></button>)}</nav>
 </div>;
}
