import {ParticipantGisDiscovery} from './ParticipantGisDiscovery';
import {isParticipantMode,participantCase,participantHome} from '../lib/participantMode';
import React, { useEffect, useRef, useState } from 'react';
import { useWorkspace } from '../context/WorkspaceContext';

const VERSION='RL-CGM-01';
const theory=[
 {title:'Discover your Resources',body:'Ein Gebäude ist ein Materiallager. Wer den Bestand und seine Mengen kennt, kann Ressourcen gezielt erhalten, den Bedarf an neuen Materialien abschätzen und Abfälle vermeiden.'},
 {title:'Find the best Circular Strategy',body:'Zirkuläre Sanierung betrachtet mehrere Wege: R1 Erhalten, R2 Reparieren und Wiederverwenden, R3 Aufarbeiten, R4 industriell Wiederaufbereiten und R5 stofflich Verwerten. Kosten sind ein wichtiges Entscheidungskriterium neben Technik und Umweltwirkung.'},
 {title:'Become a Decision Guardian',body:'Kreislaufwirtschaft verbindet Ressourcenerhalt mit Verantwortung. Eine belastbare Entscheidung braucht nachvollziehbare Daten, technische Nachweise und einen transparenten Umgang mit Unsicherheit.'},
] as const;
const taskHelp=[
 {module:'Product Twin',nav:'product_twin',target:'mission-quantity',layer:null,label:'Zur Mengenberechnung',hint:'Suche in der Quantity Engine die Nettofläche aller Fassadenelemente, nicht die Fläche eines einzelnen Elements.'},
 {module:'Circular Decision Compass',nav:'decision_compass',target:'mission-strategy-selector',layer:'ECONOMIC',label:'Zum Decision Compass – Wirtschaftlichkeit',hint:'Wähle R2 REPAIR/REUSE und R3 REFURBISH nacheinander. In Ebene 2. Wirtschaftlichkeit findest du jeweils Gesamtkosten (Netto). Die Strategiekarten zeigen ebenfalls die vollständigen Nettokosten. Verwende weder die Zwischensumme noch die Kostenspanne.'},
 {module:'Circular Decision Compass',nav:'decision_compass',target:'mission-technical',layer:'TECHNICAL',label:'Zur technischen Prüfung',hint:'Öffne die Ebene 1. Technik. Prüfe den technischen Gesamtstatus und die erforderlichen Nachweise, bevor du über die endgültige Freigabe entscheidest.'},
] as const;
const tasks=[
 {id:'M01',title:'Resource Detective',question:'Ermittle die gesamte Nettofläche der sechs Fassadenelemente im Testprojekt (m²).',fields:['Nettofläche in m²']},
 {id:'M02',title:'Circular Strategist',question:'Vergleiche R2 REPAIR/REUSE und R3 REFURBISH. Ermittle die beiden vollständigen Nettokosten in EUR.',fields:['R2 netto in EUR','R3 netto in EUR']},
 {id:'M03',title:'Decision Guardian',question:'Kann auf Basis der vorliegenden technischen Nachweise eine endgültige fachliche Freigabe erteilt werden?',fields:[]},
] as const;
type CaseId='X'|'Y';
type Outcome='answered'|'skipped'|'aborted';
type Entry={id:string;elapsedMs:number;outcome:Outcome;answers:(number|string)[];correct:boolean|null;modules:string[];helpUses:number};
type Result={version:string;runId:string;caseId:CaseId;entries:Entry[];rating:number|null;usability:number|null;status:'completed'|'aborted';totalTaskMs:number};
const btn='rounded-lg min-h-11 px-4 py-2 font-semibold text-sm bg-[#063D2F] text-white disabled:opacity-40';
const secondary='rounded-lg min-h-11 px-4 py-2 text-sm border border-[#063D2F]/30 disabled:opacity-40';
const formatTime=(ms:number)=>{const s=Math.round(ms/1000);return Math.floor(s/60)+':'+String(s%60).padStart(2,'0');};
function correctAnswer(index:number,caseId:CaseId,answers:(number|string)[]){
 if(index===0)return answers[0]===24;
 if(index===1)return answers[0]===(caseId==='X'?47000:48000)&&answers[1]===(caseId==='X'?56500:57500);
 return answers[0]==='no';
}
export function CircularMissionFrame({children}:{children:React.ReactNode}){
 const {activeProject,activeNav,setActiveNav,syncStatus}=useWorkspace();
 const participant=isParticipantMode();
 const participantToken=useRef<string>('');
 const home=participant?participantHome():'/';
 const [pilot,setPilot]=useState<boolean|null>(participant?true:null);
 const isMission=participant||window.location.pathname.replace(/\/$/,'')==='/circular-mission';
 const [consent,setConsent]=useState(false);
 const [caseId,setCaseId]=useState<CaseId>(participant?participantCase():'X');
 const [runId,setRunId]=useState('');
 const [entries,setEntries]=useState<Entry[]>([]);
 const [answers,setAnswers]=useState<string[]>([]);
 const [stage,setStage]=useState<'intro'|'theory'|'running'|'feedback'|'done'>('intro');
 const [rating,setRating]=useState<number|null>(null);
 const [usability,setUsability]=useState<number|null>(null);
 const [status,setStatus]=useState<'completed'|'aborted'>('completed');
 const [sending,setSending]=useState(false);
 const [receipt,setReceipt]=useState('');
 const [finalResult,setFinalResult]=useState<Result|null>(null);
 const [copyStatus,setCopyStatus]=useState('');
 const startRef=useRef(0);
 const modules=useRef(new Set<string>());
 const actionLock=useRef(false);
 const helpUses=useRef(0);
 const [jump,setJump]=useState(0);
 const [jumpStatus,setJumpStatus]=useState('');
 const missionRef=useRef<HTMLElement>(null);
 const [showReturn,setShowReturn]=useState(false);
 const caseMatch=activeProject?.isDemo===true&&activeProject.name===('IHK SYNTHETIC '+caseId);
 const task=tasks[entries.length];
 const help=taskHelp[entries.length];
 useEffect(()=>{
  if(!jump||stage!=='running'||!help||activeNav!==help.nav)return;
  let frame=0;let tries=0;
  const locate=()=>{const layer=help.layer?document.getElementById('mission-layer-'+help.layer):null;if(layer&&layer.getAttribute('aria-pressed')!=='true'){layer.click();frame=requestAnimationFrame(locate);return;}const target=document.getElementById(help.target);if(target&&(!help.layer||layer?.getAttribute('aria-pressed')==='true')){target.scrollIntoView({block:'start'});target.focus({preventScroll:true});setJumpStatus('Gesuchter Bereich geöffnet.');setShowReturn(true);setJump(0);return;}if(++tries<60){frame=requestAnimationFrame(locate);}else{setJumpStatus('Bereich nicht verfügbar. Bitte prüfe die Ansicht oder melde dies der Testleitung.');setJump(0);}};
  frame=requestAnimationFrame(locate);return()=>cancelAnimationFrame(frame);
 },[jump,stage,help,activeNav]);
 const returnToMission=()=>{missionRef.current?.scrollIntoView({block:'start'});missionRef.current?.focus({preventScroll:true});setShowReturn(false);};
 useEffect(()=>{if(participant)return;let alive=true;fetch('/api/health',{cache:'no-store'}).then(r=>r.ok?r.json():null).then(d=>{if(alive)setPilot(d?.pilotMode===true);}).catch(()=>{if(alive)setPilot(false);});return()=>{alive=false;};},[]);
 useEffect(()=>{if(stage==='running')modules.current.add(activeNav);},[activeNav,stage]);
 useEffect(()=>{if(stage!=='running'&&stage!=='feedback'&&stage!=='theory')return;const warn=(e:BeforeUnloadEvent)=>{e.preventDefault();e.returnValue='';};window.addEventListener('beforeunload',warn);return()=>window.removeEventListener('beforeunload',warn);},[stage]);
 const start=()=>{if(!consent||!caseMatch||syncStatus!=='SAVED_LOCAL')return;setRunId(crypto.randomUUID());setEntries([]);setAnswers([]);setActiveNav('dashboard');actionLock.current=false;setStage('theory');};
 const beginTask=()=>{if(stage!=='theory'||!caseMatch||syncStatus!=='SAVED_LOCAL')return;modules.current=new Set([activeNav]);helpUses.current=0;setJump(0);setJumpStatus('');setShowReturn(false);startRef.current=performance.now();actionLock.current=false;setStage('running');};
 const numeric=(s:string)=>s.trim()!==''&&Number.isFinite(Number(s))&&Number(s)>=0&&Number(s)<=1e9;
 const valid=!!task&&(task.fields.length?task.fields.every((_,i)=>numeric(answers[i]??'')):['yes','no'].includes(answers[0]??''));
 const finish=(outcome:Outcome)=>{
  if(stage!=='running'||!task||actionLock.current)return;
  if(outcome==='answered'&&(!valid||!caseMatch))return;
  actionLock.current=true;
  const submitted=outcome==='answered'?(task.fields.length?task.fields.map((_,i)=>Number(answers[i])):[answers[0]]):[];
  const item:Entry={id:task.id,elapsedMs:Math.max(0,Math.round(performance.now()-startRef.current)),outcome,answers:submitted,correct:outcome==='answered'?correctAnswer(entries.length,caseId,submitted):null,modules:[...modules.current],helpUses:helpUses.current};
  const next=[...entries,item];setEntries(next);setAnswers([]);setJump(0);setShowReturn(false);
  if(outcome==='aborted'||next.length===tasks.length){setStatus(outcome==='aborted'?'aborted':'completed');setStage('feedback');}
  else{setStage('theory');}
  setTimeout(()=>{actionLock.current=false;},0);
 };
 const send=async()=>{
  if(sending)return;
  const data:Result={version:VERSION,runId,caseId,entries,rating,usability,status,totalTaskMs:entries.reduce((s,e)=>s+e.elapsedMs,0)};
  setFinalResult(data);setSending(true);setReceipt('');
  try{
   if(participant&&!participantToken.current){
    const session=await fetch('/api/participant/session',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});
    if(!session.ok)throw Error('session');
    const info=await session.json();if(typeof info.token!=='string')throw Error('session');
    participantToken.current=info.token;
   }
   const response=await fetch(participant?'/api/participant/mission-results':'/api/pilot/mission-results',{method:'POST',headers:{'Content-Type':'application/json',...(participant?{'X-Participant-Session':participantToken.current}:{})},body:JSON.stringify(data)});const result=await response.json();if(!response.ok||result.ok!==true)throw Error('submission');setReceipt(result.storage==='POSTGRESQL'?'Messprotokoll dauerhaft gespeichert.':'Messprotokoll nur vorübergehend gespeichert. Bitte kopieren und der Testleitung geben.');}
  catch{setReceipt('Übermittlung nicht bestätigt. Bitte das Ergebnis kopieren und der Testleitung geben.');}
  finally{setSending(false);setStage('done');}
 };
 const copy=async()=>{if(!finalResult)return;try{await navigator.clipboard.writeText(JSON.stringify(finalResult,null,2));setCopyStatus('Ergebnis kopiert.');}catch{setCopyStatus('Kopieren nicht möglich. Die Testleitung kann das Protokoll unten markieren.');}};
 if(participant&&new URLSearchParams(window.location.search).get('expert')==='1')return <><section className="mb-5 rounded-xl border border-[#C6A45A] bg-[#F7F5EF] p-4"><strong className="text-[#063D2F]">ResourceLoop AI · Expert Challenge · Fall {caseId}</strong><p className="text-sm">Direkter Produktzugang. Verwenden Sie Product Twin, Szenarienvergleich und Circular Decision Compass. Bitte keine Projektdaten ändern. Antworten und Zeitmessung erfolgen ausschließlich im separaten Expertentest.</p></section>{caseMatch?children:<p role="alert">Testfall nicht bereit. Bitte die Testleitung informieren.</p>}</>;
 if(!isMission)return <>{pilot&&<div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#C6A45A] bg-[#F7F5EF] p-4"><div><strong className="text-[#063D2F]">IHK Rescue Challenge</strong><p className="text-xs">IHK-Nutzervalidierung · automatische Zeitmessung</p></div><a className={btn} href="/circular-mission">Mission öffnen</a></div>}{children}</>;
 if(pilot!==true)return <p role="status">{pilot===null?'Geschützten Testmodus prüfen …':'Mission nur im geschützten Pilot verfügbar.'}</p>;
 return <><section ref={missionRef} tabIndex={-1} aria-label="IHK Rescue Challenge" className="mb-6 rounded-2xl border border-[#C6A45A] bg-white shadow-sm overflow-hidden">
 <header className="bg-[#063D2F] p-5 text-[#F7F5EF]"><div className="text-xs uppercase tracking-widest text-[#C6A45A]">ResourceLoop AI · IHK Validation</div><h1 className="text-2xl font-semibold">IHK Rescue Challenge</h1><p className="text-sm">Preserve value. Make better decisions.</p></header>
 <div className="space-y-4 p-5">
 {stage==='intro'&&<><h2 className="text-lg font-semibold">Jedes Gebäude verdient eine zweite Chance.</h2><p>Lineares Wirtschaften folgt dem Prinzip Rohstoffe entnehmen, produzieren, nutzen und entsorgen. Zirkuläres Wirtschaften versucht, bestehende Produkte und Materialien möglichst lange im Kreislauf zu halten. Deine Mission: eine bestehende Fassade verantwortungsvoll sanieren, Werte erhalten und Abfälle vermeiden.</p><p>Du bearbeitest drei kurze Aufgaben im echten ResourceLoop-Piloten. Nutze die Navigation, suche die benötigten Informationen und beantworte jede Aufgabe. Bitte ändere keine Projektdaten. Es geht um das Produkt, nicht um deine Leistung.</p><p className="text-sm">Die Zeit startet automatisch, sobald du nach der Theorie auf „Aufgabe starten“ klickst, und endet beim Absenden, Überspringen oder Abbrechen jeder Aufgabe. Einführung, Theorie und Feedback zählen nicht zur Aufgabenzeit. Kein Timer muss bedient werden. Die Aufgabenzeit enthält auch Suchzeit und Unterbrechungen. Richtigkeit und ausgelassene Aufgaben werden getrennt erfasst.</p>{participant?<p className="text-sm">Zugewiesener Testfall: {caseId}</p>:<label className="block text-sm font-medium">Fall laut Testleitung <select className="ml-2 border rounded p-2" value={caseId} onChange={e=>setCaseId(e.target.value as CaseId)}><option value="X">X</option><option value="Y">Y</option></select></label>}<p className="text-sm">{caseMatch?'Testfall passend geladen.':'Testfall nicht bereit. Bitte die Testleitung informieren.'}</p><label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1 h-5 w-5 shrink-0" checked={consent} onChange={e=>setConsent(e.target.checked)}/>Ich nehme freiwillig teil. Aufgabenzeit, Antworten, besuchte Module, Hilfenutzung, Ergebnis und zwei freiwillige Bewertungen werden mit einer zufälligen Test-ID im Pilot protokolliert und bei aktivierter dauerhafter Datensicherung in einer geschützten Datenbank gespeichert. Keine Namen, E-Mail-Adressen oder realen Projektdaten eingeben. Abbruch jederzeit möglich; ein noch nicht übermittelter Test kann verworfen werden.</label><div className="flex flex-wrap gap-2"><button className={btn} disabled={!consent||!caseMatch||syncStatus!=='SAVED_LOCAL'} onClick={start}>Mission starten</button><a className={secondary} href={home}>Zur Pilotübersicht</a></div><p className="text-xs text-[#6E8276]">Testleitung erläutert Zweck und Aufbewahrung vor Beginn. Bitte kopiere das Ergebnis, falls die dauerhafte Speicherung nicht bestätigt wird.</p></>}
 {stage==='theory'&&task&&<><div className="text-xs font-semibold tracking-widest text-[#063D2F]">MISSION {entries.length+1} / {tasks.length} · THINK CIRCULAR</div><h2 className="text-xl font-semibold">{theory[entries.length].title}</h2><div className="rounded-xl bg-[#F7F5EF] p-4"><strong>Warum ist das zirkulär?</strong><p className="mt-2">{theory[entries.length].body}</p></div><p className="text-sm text-[#6E8276]">Die Zeitmessung ist noch nicht aktiv. Lies in Ruhe und starte anschließend die praktische Aufgabe.</p>{!caseMatch&&<p role="alert">Bitte den korrekten Testfall laden.</p>}<div className="flex flex-wrap gap-2"><button className={btn} disabled={!caseMatch||syncStatus!=='SAVED_LOCAL'} onClick={beginTask}>Aufgabe starten</button><a className={secondary} href={home}>Ohne Übermittlung beenden</a></div></>}
 {stage==='running'&&task&&<><div className="flex justify-between gap-3 text-xs font-semibold"><span>MISSION {entries.length+1} / {tasks.length} · {task.title}</span><span className="text-[#063D2F]">Zeitmessung aktiv</span></div><div className="h-2 rounded bg-[#F7F5EF]" role="progressbar" aria-label="Abgeschlossene Missionen" aria-valuemin={0} aria-valuemax={tasks.length} aria-valuenow={entries.length}><div className="h-2 rounded bg-[#C6A45A]" style={{width:(entries.length/tasks.length*100)+'%'}}/></div><h2 className="text-lg font-semibold">{task.question}</h2><p className="text-xs text-[#6E8276]">Nutze die Produktansicht unterhalb und die normale Navigation. Keine Daten verändern.</p>{help&&<details key={task.id} onToggle={e=>{if(e.currentTarget.open)helpUses.current=Math.min(10000,helpUses.current+1);}} className="rounded-lg border border-[#C6A45A] bg-[#F7F5EF] p-3 text-sm"><summary className="cursor-pointer font-medium">Wo finde ich die Informationen?</summary><p className="mt-2 font-medium">{activeNav===help.nav?'Du bist bereits im richtigen Modul.':`Öffne ${help.module}.`}</p><p className="mt-1">{help.hint}</p><button type="button" className={secondary+' mt-2 min-h-11'} onClick={()=>{setJumpStatus('');setActiveNav(help.nav);setJump(n=>n+1);}}>{help.label}</button><p role="status" className="mt-1 text-xs">{jumpStatus}</p><p className="mt-1 text-xs">Die Zeitmessung läuft weiter. Die Hilfe verrät keine Lösung.</p></details>}{task.fields.length>0?<div className="grid gap-3 sm:grid-cols-2">{task.fields.map((label,i)=><label key={label} className="text-sm font-medium">{label}<input type="number" min="0" max="1000000000" step="any" inputMode="decimal" className="mt-1 block w-full rounded border p-2" value={answers[i]??''} onChange={e=>setAnswers(prev=>{const next=[...prev];next[i]=e.target.value;return next;})}/></label>)}</div>:<fieldset className="flex gap-4"><legend className="sr-only">Fachfreigabe möglich?</legend>{[['yes','Ja'],['no','Nein']].map(([value,label])=><label key={value} className="flex items-center gap-2"><input type="radio" name="mission-answer" checked={answers[0]===value} onChange={()=>setAnswers([value])}/>{label}</label>)}</fieldset>}{!caseMatch&&<p role="alert">Testfall gewechselt. Bitte Mission abbrechen und mit korrektem Fall neu starten.</p>}<div className="flex flex-wrap gap-2"><button className={btn} disabled={!valid||!caseMatch} onClick={()=>finish('answered')}>Antwort abgeben</button><button className={secondary} onClick={()=>finish('skipped')}>Nicht gefunden / überspringen</button><button className={secondary} onClick={()=>finish('aborted')}>Test abbrechen</button></div></>}
 {stage==='feedback'&&<><h2 className="font-semibold text-lg">Mission beendet – kurzes Feedback</h2><p className="text-sm">Zwei kurze Fragen (freiwillig). Die Zeitmessung ist beendet.</p>{[{key:"usability",question:"Wie einfach war die Bedienung von ResourceLoop AI?",low:"sehr schwierig",high:"sehr einfach",value:usability,set:setUsability},{key:"rating",question:"Wie hilfreich war ResourceLoop AI für diese Aufgaben?",low:"nicht hilfreich",high:"sehr hilfreich",value:rating,set:setRating}].map(q=><fieldset key={q.key} className="rounded-xl border border-[#063D2F]/20 p-3"><legend className="px-1 text-sm font-semibold">{q.question}</legend><div className="grid grid-cols-5 gap-1 sm:gap-2">{[1,2,3,4,5].map(n=><label key={n} className={"flex min-h-11 cursor-pointer items-center justify-center gap-1 rounded-lg border text-sm font-semibold "+(q.value===n?"bg-[#063D2F] text-white border-[#063D2F]":"bg-white border-[#063D2F]/25")}><input type="radio" className="h-4 w-4 accent-[#C6A45A]" name={q.key} checked={q.value===n} onChange={()=>q.set(n)}/>{n}</label>)}</div><div className="mt-2 flex justify-between gap-2 text-xs"><span>1 = {q.low}</span><span>5 = {q.high}</span></div>{q.value!==null&&<button type="button" className="mt-2 text-xs underline min-h-8" onClick={()=>q.set(null)}>Auswahl zurücksetzen</button>}</fieldset>)}<div className="flex flex-wrap gap-2"><button className={btn} onClick={()=>void send()} disabled={sending}>{sending?'Übermittlung …':'Ergebnis übermitteln'}</button><a className={secondary} href={home}>Ohne Übermittlung beenden</a></div></>}
 {stage==='done'&&finalResult&&<><h2 className="text-xl font-semibold">{status==='completed'?'Circular Hero – Rescue Challenge abgeschlossen!':'Mission abgebrochen'}</h2><p role="status">{receipt}</p><div className="grid grid-cols-2 gap-3"><div className="bg-[#F7F5EF] rounded p-3"><strong>Aufgabenzeit</strong><div className="text-xl">{formatTime(finalResult.totalTaskMs)}</div></div><div className="bg-[#F7F5EF] rounded p-3"><strong>Aufgabenerfolg</strong><div className="text-xl">{entries.filter(e=>e.correct===true).length}/{tasks.length}</div></div></div><ul className="text-sm space-y-1">{entries.map(e=><li key={e.id}>{e.id}: {formatTime(e.elapsedMs)} · {e.correct===true?'richtig':e.correct===false?'falsch':e.outcome==='skipped'?'übersprungen':'abgebrochen'}</li>)}</ul><p className="text-sm">Danke! Du hast uns geholfen, ressourcenschonende Sanierungsentscheidungen verständlicher zu machen. Die Auszeichnung würdigt deine Teilnahme, nicht deine Punktzahl. Das Ergebnis ist ein Nutzertest, keine fachliche Freigabe.</p><div className="flex flex-wrap gap-2"><button className={secondary} onClick={()=>void copy()}>Eigenes Messprotokoll kopieren</button>{receipt!=='Messprotokoll dauerhaft gespeichert.'&&<button className={btn} onClick={()=>void send()} disabled={sending}>Erneut übermitteln</button>}<a className={secondary} href={home}>Zur Pilotübersicht</a></div><p role="status" className="text-xs">{copyStatus}</p><details className="text-xs"><summary>Eigenes Messprotokoll anzeigen</summary><pre className="whitespace-pre-wrap break-all">{JSON.stringify(finalResult,null,2)}</pre></details></>}
 </div></section>{stage==='running'&&children}{stage==='running'&&showReturn&&<button type="button" className={btn+' fixed bottom-4 right-4 z-40 shadow-lg'} onClick={returnToMission}>Zur Antwort zurück ↑</button>}{participant&&stage==='done'&&status==='completed'&&<ParticipantGisDiscovery/>}</>;
}
