import React,{useEffect,useRef,useState} from 'react';
import L from 'leaflet';
import {participantCase} from '../lib/participantMode';
import type {GisMeasurement} from '../lib/gisValidation';
type Match={displayName:string;lat:number;lon:number};
export function ParticipantGisDiscovery(){
 const [consent,setConsent]=useState(false),[address,setAddress]=useState({street:'',houseNumber:'',postalCode:'',city:''}),[matches,setMatches]=useState<Match[]>([]),[selected,setSelected]=useState<Match|null>(null),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[tiles,setTiles]=useState(''),[rating,setRating]=useState(''),[result,setResult]=useState('');
 const [submitting,setSubmitting]=useState(false),[submitted,setSubmitted]=useState(false);
 const pending=useRef<GisMeasurement|null>(null),sending=useRef(false),attempted=useRef(false);
 const token=useRef(''),mapNode=useRef<HTMLDivElement|null>(null),request=useRef<AbortController|null>(null);
 useEffect(()=>()=>request.current?.abort(),[]);
 useEffect(()=>{
  if(!consent||!selected||!mapNode.current)return;
  const map=L.map(mapNode.current).setView([selected.lat,selected.lon],17);
  let failed=false;
  setTiles('Karte lädt …');
  const layer=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>-Mitwirkende'});
  layer.on('tileerror',()=>{failed=true;setTiles('Einige Kartenkacheln konnten nicht geladen werden. Bitte erneut versuchen.');});
  layer.on('load',()=>{if(!failed)setTiles('Karte geladen.');});
  layer.addTo(map);
  L.circleMarker([selected.lat,selected.lon],{radius:9,color:'#063D2F',fillColor:'#C6A45A',fillOpacity:1,weight:3}).addTo(map);
  const observer=new ResizeObserver(()=>map.invalidateSize());observer.observe(mapNode.current);
  return()=>{observer.disconnect();map.remove();};
 },[consent,selected]);
 const revoke=()=>{if(sending.current||submitted)return;pending.current=null;attempted.current=false;request.current?.abort();setConsent(false);setSelected(null);setMatches([]);setAddress({street:'',houseNumber:'',postalCode:'',city:''});setBusy(false);setMessage('');setTiles('');setResult('');setRating('');};
 const search=async(e:React.FormEvent)=>{
  e.preventDefault();if(!consent||busy||submitting||submitted||pending.current)return;
  attempted.current=true;
  const ctrl=new AbortController();request.current=ctrl;setBusy(true);setRating('');setResult('');setSelected(null);setMatches([]);setTiles('');setMessage('Adresse wird gesucht …');
  try{
   if(!token.current){
    const session=await fetch('/api/participant/session',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}',signal:ctrl.signal});const data=await session.json();
    if(!session.ok||typeof data.token!=='string')throw Error('Testsitzung nicht verfügbar.');
    token.current=data.token;
   }
   const response=await fetch('/api/participant/gis/geocode',{method:'POST',headers:{'Content-Type':'application/json','X-External-GIS-Consent':'confirmed','X-Participant-Session':token.current},body:JSON.stringify({...address,country:'Deutschland'}),signal:ctrl.signal});
   const data=await response.json();
   if(ctrl.signal.aborted)return;
   if(response.status===403)token.current='';
   if(!response.ok||!Array.isArray(data.matches)||!data.matches.length){setMessage(data.message||'Keine Adresse gefunden. Bitte Eingabe prüfen.');return;}
   const valid:Match[]=data.matches.filter((m:Match)=>m&&typeof m.displayName==='string'&&Number.isFinite(m.lat)&&Math.abs(m.lat)<=90&&Number.isFinite(m.lon)&&Math.abs(m.lon)<=180);
   setMatches(valid);
   if(data.status==='VERIFIED'&&valid.length===1){setSelected(valid[0]);setMessage('Adressgenauer Treffer laut OpenStreetMap.');}
   else setMessage(valid.length?'Bitte den passenden Adresstreffer auswählen.':'Keine gültigen Koordinaten verfügbar.');
  }catch{if(!ctrl.signal.aborted)setMessage('Adressdienst nicht erreichbar. Bitte später erneut versuchen.');}
  finally{if(!ctrl.signal.aborted)setBusy(false);}
 };
 const submit=async()=>{
  if(!consent||!rating||!attempted.current||busy||sending.current||submitted)return;
  if(rating==='yes'&&tiles!=='Karte geladen.'&&!pending.current)return;
  sending.current=true;setSubmitting(true);setResult('');
  const payload:GisMeasurement=pending.current??{version:'RL-GIS-01',runId:crypto.randomUUID(),caseId:participantCase(),outcome:rating as GisMeasurement['outcome'],addressFound:matches.length>0,mapLoaded:tiles==='Karte geladen.',consentVersion:'RL-GIS-01-consent-2026-12-14'};
  pending.current=payload;
  try{
   for(let attempt=0;attempt<2;attempt++){
    if(!token.current){
     const session=await fetch('/api/participant/session',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});
     const data=await session.json();if(!session.ok||typeof data.token!=='string')throw Error('session');
     token.current=data.token;
    }
    const response=await fetch('/api/participant/gis/results',{method:'POST',headers:{'Content-Type':'application/json','X-External-GIS-Consent':'confirmed','X-Participant-Session':token.current},body:JSON.stringify(payload)});
    if(response.status===403&&attempt===0){token.current='';continue;}
    const data=await response.json();if(!response.ok||data.ok!==true||data.storage!=='POSTGRESQL')throw Error('storage');
    setSubmitted(true);setResult('Vielen Dank! Deine GIS-Mission wurde gespeichert. Test-ID: '+payload.runId);return;
   }
   throw Error('session');
  }catch{setResult('Speicherung nicht bestätigt. Bitte erneut abgeben. Deine bisherigen Kernmissionen bleiben davon unberührt.');}
  finally{sending.current=false;setSubmitting(false);}
 };
 return <section aria-label="GIS Entdeckungsmission" className="mt-6 rounded-2xl border border-[#C6A45A] bg-white p-5 space-y-4">
  <header><p className="text-xs font-semibold tracking-widest text-[#063D2F]">BONUS · LOCATION INTELLIGENCE</p><h2 className="text-xl font-semibold">Entdecke ein Gebäude auf der Karte</h2><p className="text-sm">Suche eine öffentliche Gebäudeadresse in Deutschland. Prüfe, ob die Karte den richtigen Standort zeigt. Freiwillig, ohne Einfluss auf deine drei gemessenen Missionen.</p></header>
  <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={consent} disabled={submitting||submitted} onChange={e=>e.target.checked?setConsent(true):revoke()}/><span>Ich stimme der externen GIS-Abfrage zu: Die öffentliche Adresse wird über den Server an Nominatim übermittelt. Kartenausschnitte und IP-Adresse werden an OpenStreetMap übertragen. Keine Privatadressen oder personenbezogenen Daten eingeben. Zustimmung jederzeit widerrufbar für zukünftige Abfragen. Bei Abgabe willige ich zusätzlich in die Speicherung der zufälligen Test-ID, des Falls X/Y, des Empfangszeitpunkts sowie der Standort- und Kartenbewertung zur Produktvalidierung ein. Keine Adresse oder Koordinaten im Messprotokoll.</span></label>
  {consent&&<><form onSubmit={search} className="grid gap-3 sm:grid-cols-2">{([['street','Straße'],['houseNumber','Hausnummer'],['postalCode','PLZ'],['city','Ort']] as const).map(([key,label])=><label key={key} className="text-sm font-medium">{label}<input required disabled={submitting||submitted||Boolean(pending.current)} maxLength={key==='postalCode'?5:120} pattern={key==='postalCode'?'[0-9]{5}':undefined} value={address[key]} onChange={e=>setAddress(a=>({...a,[key]:e.target.value}))} className="mt-1 block w-full rounded border p-2"/></label>)}<button type="submit" disabled={busy||submitting||submitted||Boolean(pending.current)} className="rounded bg-[#063D2F] px-4 py-3 text-white disabled:opacity-50">{busy?'Suche läuft …':'Adresse suchen'}</button></form>
  <p role="status" className="text-sm">{message}</p>
  {matches.length>0&&<div className="space-y-2">{matches.map((m,i)=><button type="button" key={i} disabled={submitting||submitted||Boolean(pending.current)} onClick={()=>{setRating('');setSelected(m);}} className="block w-full text-left border rounded p-2 text-sm">{m.displayName}</button>)}</div>}
  {selected&&<><p className="text-sm font-medium">Ausgewählter Standort: {selected.displayName}</p><div ref={mapNode} aria-label="Interaktive Standortkarte" className="relative z-0 h-[340px] w-full rounded border"/><p role="status" className="text-xs">{tiles}</p><p className="text-xs">OpenStreetMap ist eine Kartenquelle, kein amtlicher Kataster- oder Schadstoffnachweis.</p></>}
  <label className="block text-sm">Hat die Karte den gesuchten Standort angezeigt?<select className="mt-1 block w-full border rounded p-2" value={rating} disabled={submitting||submitted||Boolean(pending.current)} onChange={e=>setRating(e.target.value)}><option value="">Bitte auswählen</option><option value="yes">Ja</option><option value="no">Nein</option><option value="unavailable">Dienst nicht verfügbar</option></select></label>
  <button type="button" disabled={!rating||!attempted.current||busy||submitting||submitted||(!pending.current&&rating==='yes'&&tiles!=='Karte geladen.')} className="rounded bg-[#063D2F] text-white px-4 py-3 disabled:opacity-50" onClick={()=>void submit()}>{submitted?'GIS-Mission abgegeben':submitting?'Speicherung läuft …':pending.current?'Erneut abgeben':'GIS-Mission abgeben'}</button>
  {result&&<p role="status" className="text-sm break-all">{result}</p>}</>}

 </section>;
}
