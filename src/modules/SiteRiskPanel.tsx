import React,{useEffect,useRef,useState} from 'react';
import L from 'leaflet';
import {useWorkspace} from '../context/WorkspaceContext';
import {RISK_SOURCES,eligibleSource,siteKey,currentEvidence,riskStatus,validEvidence,type RiskKey,type SiteEvidence,type SiteLayer} from '../engine/siteRisk';

const field='w-full border border-[#101714]/20 rounded p-2 text-sm';
const button='rounded bg-[#063D2F] text-white px-3 py-2 text-xs disabled:opacity-40';
const keys=Object.keys(RISK_SOURCES) as RiskKey[];
function layersFromXml(xml:string):SiteLayer[]{
 const doc=new DOMParser().parseFromString(xml,'application/xml');
 if(doc.querySelector('parsererror'))return [];
 return Array.from(doc.getElementsByTagNameNS('*','Layer')).flatMap(el=>{
  const name=Array.from(el.children).find(c=>c.localName==='Name')?.textContent?.trim();
  const title=Array.from(el.children).find(c=>c.localName==='Title')?.textContent?.trim();
  return name?[{name,title:title||name}]:[];
 }).filter((v,i,a)=>a.findIndex(x=>x.name===v.name)===i);
}
export const SiteRiskPanel:React.FC=()=>{
 const {activeProject,activeBuilding,updateBuilding,setActiveNav}=useWorkspace();
 const [key,setKey]=useState<RiskKey>('flood');
 const [layers,setLayers]=useState<SiteLayer[]>([]),[layer,setLayer]=useState(''),[status,setStatus]=useState('Noch nicht abgerufen'),[tile,setTile]=useState('Keine Kartenansicht geladen');
 const [finding,setFinding]=useState<SiteEvidence['finding']>('UNKNOWN'),[source,setSource]=useState(''),[date,setDate]=useState(''),[scope,setScope]=useState(''),[note,setNote]=useState(''),[message,setMessage]=useState('');
 const ref=useRef<HTMLDivElement|null>(null),map=useRef<L.Map|null>(null);
 const request=useRef(0);const location=activeBuilding?.location;
 const site=location?siteKey(location):'';
 const cfg=RISK_SOURCES[key];
 const evidence=activeBuilding?.siteRiskEvidence??[];
 const eligible=!!location&&eligibleSource(key,location);
 useEffect(()=>{request.current++;setLayers([]);setLayer('');setStatus('Noch nicht abgerufen');setTile('Keine Kartenansicht geladen');const e=evidence.find(x=>x.key===key&&x.site===site);setFinding(e?.finding??'UNKNOWN');setSource(e?.source??'');setDate(e?.date??'');setScope(e?.scope??'');setNote(e?.note??'');setMessage('');},[key,site]);
 useEffect(()=>{if(!ref.current||!eligible||!location||!layer)return;
 const m=L.map(ref.current).setView([location.latitude!,location.longitude!],13);map.current=m;
 L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',maxZoom:19}).addTo(m);
 setTile('Kartenkacheln werden geladen – Gefahr bleibt UNKNOWN');
 let failed=false;
 const attribution=key==='rain'?'&copy; <a href="https://www.bkg.bund.de">BKG</a> · <a href="https://www.govdata.de/dl-de/by-2-0">dl-de/by-2-0</a> · <a href="https://sgx.geodatenzentrum.de/web_public/gdz/datenquellen/datenquellen_hwk_srg.pdf">Datenquellen</a> · Datenstand im Produkt prüfen':cfg.license;
 const overlay=L.tileLayer.wms(cfg.url,{layers:layer,format:'image/png',transparent:true,version:'1.3.0',attribution});
 overlay.on('tileerror',()=>{failed=true;setTile('Kachelfehler – keine belastbare Kartenansicht')});overlay.on('load',()=>{if(!failed)setTile('Kartenkacheln geladen – visuelle Prüfung erforderlich; keine automatische Gefahrenklasse')});overlay.addTo(m);
 L.circleMarker([location.latitude!,location.longitude!],{radius:6,color:'#063D2F',fillColor:'#C6A45A',fillOpacity:1}).addTo(m);
 return()=>{m.remove();map.current=null;};
 },[layer,key,site,eligible]);
 if(!activeProject||!activeBuilding||!location)return null;
 const fetchLayers=async()=>{if(!eligible||cfg.mode!=='WMS')return;const op=++request.current;setStatus('Abruf läuft…');setLayers([]);setLayer('');try{const r=await fetch('/api/geo/risk-capabilities/'+key);const d=await r.json();if(op!==request.current)return;if(!r.ok||typeof d.xml!=='string')throw Error('unavailable');const ls=layersFromXml(d.xml);if(!ls.length)throw Error('empty');setLayers(ls);setStatus('Metadaten abgerufen '+d.retrievedAt+' · '+ls.length+' Layer. Kartenansicht separat prüfen.');}catch{if(op===request.current)setStatus('UNAVAILABLE – Metadatenabruf fehlgeschlagen. Gefahr UNKNOWN.');}};
 const save=()=>{const e:SiteEvidence={key,site,finding,source,date,scope,note,savedAt:new Date().toISOString()};if(finding!=='UNKNOWN'&&!validEvidence(e)){setMessage('Quelle, gültiges Datum, räumlicher Geltungsbereich und Befund sind erforderlich.');return;}updateBuilding(activeProject.id,activeBuilding.id,{siteRiskEvidence:[...evidence.filter(x=>x.key!==key),e]},'Standort-Risikoevidenz '+key+' / '+finding+' (Nutzereingabe, keine Fachfreigabe)');setMessage('Dokumentiert. Keine automatische Fachfreigabe.');};
 return <section className="bg-white border border-[#101714]/10 rounded-md p-5 space-y-4">
 <h2 className="text-lg font-bold text-[#063D2F]">03 · Climate &amp; Environmental Risk Intelligence</h2>
 <p className="text-sm">Amtliche Karten als Orientierung; Befunde erst nach manueller Prüfung dokumentieren. UNKNOWN ist nicht risikoarm. Keine Aussage über die Tragfähigkeit, Schadstofffreiheit oder Gebäudeschäden.</p>
 <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2">{keys.map(k=><button type="button" key={k} className={'text-left p-3 border rounded '+(key===k?'border-[#C6A45A] bg-[#F7F5EF]':'border-[#101714]/10')} onClick={()=>setKey(k)}><strong>{RISK_SOURCES[k].label}</strong><br/><span className="text-xs">{riskStatus(evidence.find(e=>e.key===k),location)} · {RISK_SOURCES[k].mode==='WMS'?'Kartenadapter':'Manuelle Auskunft'}</span></button>)}</div>
 <div className="border rounded p-3 space-y-2"><h3 className="font-semibold">{cfg.provider}</h3><a href={cfg.portal} target="_blank" rel="noreferrer" className="underline text-[#063D2F]">Amtliches Portal / Produktinformationen</a><p className="text-xs">{cfg.license}</p>
 {key==='contamination'&&location.city.toLowerCase().trim()==='bielefeld'&&<a href="https://service.bielefeld.de/detail/-/vr-bis-detail/dienstleistung/7264774/show" target="_blank" rel="noreferrer" className="block underline">Bielefeld: Altlastenkataster-Auskunft beantragen</a>}
 {cfg.mode==='WMS'&&<><button className={button} disabled={!eligible} onClick={fetchLayers}>Verfügbare Kartenlayer abrufen</button><p className="text-xs">{eligible?status:'Bestätigte Koordinaten und passender Geltungsbereich erforderlich.'}</p>{layers.length>0&&<label className="text-xs block">Layer anhand amtlicher Bezeichnung wählen<select className={field} value={layer} onChange={e=>setLayer(e.target.value)}><option value="">Layer auswählen</option>{layers.map(l=><option value={l.name} key={l.name}>{l.title} ({l.name})</option>)}</select></label>}{layer&&eligible&&<><div ref={ref} className="h-[340px] w-full rounded border z-10"/><p className="text-xs">{tile}</p></>}</>}
 {key==='weather'&&<p className="text-xs">Nur aktuelle amtliche Warnkarten; keine langfristige Klima- oder Wetterhistorie. Warnzeitraum im Original prüfen. Kein Ersatz für DWD-Warnkanäle.</p>}
 <p className="bg-[#F7F5EF] p-3 text-sm">Prüfvorschlag: {cfg.measure}</p></div>
 <div className="grid sm:grid-cols-2 gap-3"><label className="text-xs">Befund (manuell geprüft)<select className={field} value={finding} onChange={e=>setFinding(e.target.value as SiteEvidence['finding'])}><option value="UNKNOWN">UNKNOWN / ungeklärt</option><option value="HINT">Hinweis vorhanden</option><option value="NO_INDICATION">Kein Hinweis im dokumentierten Geltungsbereich</option></select></label><label className="text-xs">Quelle / Dokument-ID<input className={field} value={source} onChange={e=>setSource(e.target.value)}/></label><label className="text-xs">Datenstand / Beobachtungsdatum<input type="date" className={field} value={date} onChange={e=>setDate(e.target.value)}/></label><label className="text-xs">Räumlicher / zeitlicher Geltungsbereich<input className={field} value={scope} onChange={e=>setScope(e.target.value)} placeholder="z. B. HQ100, Flurstück, Maßstab"/></label><label className="text-xs sm:col-span-2">Befund, Grenzen, ggf. Gutachten<textarea className={field} value={note} onChange={e=>setNote(e.target.value)}/></label></div>
 <button className={button} onClick={save}>Befund speichern</button> <button className={button} onClick={()=>setActiveNav('renovation_cost')}>Prüfmaßnahmen im Kostenmodul</button>{message&&<p role="status">{message}</p>}
 <p className="text-xs">Nur standortgebundene Evidenz. Manuelle Befunde sind USER_PROVIDED, nicht amtlich verifiziert. Kein Hinweis bedeutet nicht Gefahrenfreiheit.</p></section>;
};
