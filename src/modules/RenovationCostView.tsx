import React, { useEffect, useMemo, useState } from 'react';
import { useWorkspace } from '../context/WorkspaceContext';
import { CASES, BUILDING_OPTIONS, buildingRows, estimateRows, makeRows, suggestCase, toCostItem, parseNonnegative, type CaseKey, type PriceRow } from '../engine/renovation';
import { calculateScenarioCosts } from '../engine/calculations';
import { emptyFinance,numberInput,type FinanceInputs,type PriceBasis } from '../engine/economics';
import { CostFinancePanel,PriceSourcesPanel } from './CostFinancePanel';
import { BuildingDecisionPanel } from './BuildingDecisionPanel';
import {writeCostWorkbook} from '../engine/costWorkbook';
import type {CostCategory} from '../types/resourceloop';
import { HAZARDS,appendHazardCosts,type HazardKey } from '../engine/materialEvidence';
import { RISK_SOURCES,siteKey,riskStatus,appendRiskCosts,type RiskKey } from '../engine/siteRisk';

const euro=(n:number|null)=>n===null?'UNKNOWN':n.toLocaleString('de-DE',{style:'currency',currency:'EUR'});
const field='w-full rounded border border-[#101714]/20 bg-white px-2 py-2 text-sm';
const panel='rounded-lg border border-[#101714]/10 bg-white p-5 space-y-3';
const button='rounded bg-[#063D2F] text-white px-3 py-2 text-sm';
type Draft={caseKey:CaseKey;rows:PriceRow[];buildings:PriceRow[][];scope:string;geo:Record<string,string>;finance:FinanceInputs;buildingFinance:FinanceInputs[]};
const geoFields=['Hochwasser / HQ100','Starkregen','Geologie / Baugrund','Fundament / Tragwerk','Wetter / Gewitter','Altlasten / Schadstoffe'];
function csvCell(s:unknown){const v=String(s??'');return '"'+(/^[=+\-@\t\r]/.test(v)?"'"+v:v).replace(/"/g,'""')+'"';}
function exportCsv(name:string,rows:PriceRow[],context:string,scope:string){
  const out=[['Kontext','Leistungsumfang','Position','Menge','Einheit','Einheitspreis netto','Quelle','Datum','Region','Unsicherheit %','Status'],...rows.map(r=>[context,scope,r.label,r.quantity,r.unit,r.price,r.source,r.date,r.region,r.uncertainty,toCostItem(r).status])].map(r=>r.map(csvCell).join(';')).join('\n');
  const url=URL.createObjectURL(new Blob(['\uFEFF'+out],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download=name;a.click();URL.revokeObjectURL(url);
}
const categories:CostCategory[]=['SURVEY','MATERIAL','LABOR','TESTING','DISASSEMBLY','DISPOSAL','TRANSPORT','STORAGE','CLEANING','REPAIR','REFURBISHMENT','INSTALLATION','MAINTENANCE','OTHER'];
function Rows({rows,onChange,vat=19}:{rows:PriceRow[];onChange:(r:PriceRow[])=>void;vat?:number}){
  const patch=(id:string,k:keyof PriceRow,v:string)=>onChange(rows.map(r=>r.id===id?{...r,[k]:v}:r));
  const sum=estimateRows(rows,vat);
  return <div className="space-y-3">
    {rows.map(r=><div key={r.id} className="border border-[#101714]/10 rounded p-3 space-y-2">
      <div className="flex justify-between gap-2"><strong>{r.label}</strong><span className="text-xs">{toCostItem(r).status}</span><button type="button" className="text-xs underline" onClick={()=>{if(window.confirm('Position entfernen?'))onChange(rows.filter(x=>x.id!==r.id));}}>Entfernen</button></div><div className="grid sm:grid-cols-3 gap-2"><input className={field} aria-label="Leistungsbeschreibung" value={r.label} onChange={e=>patch(r.id,'label',e.target.value)}/><input className={field} aria-label="Einheit" value={r.unit} onChange={e=>patch(r.id,'unit',e.target.value)}/><select className={field} value={r.basis??'ASSUMPTION'} onChange={e=>patch(r.id,'basis',e.target.value)}>{(['OFFER','PUBLIC_TARIFF','LICENSED_REFERENCE','ASSUMPTION','INDEXED_ESTIMATE'] as PriceBasis[]).map(b=><option key={b}>{b}</option>)}</select></div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
      {([['quantity','Menge ('+r.unit+')'],['price','Einheitspreis netto €'],['source','Quelle / Angebot'],['date','Preisdatum (JJJJ-MM-TT)'],['region','Region / PLZ'],['uncertainty','Unsicherheit %']] as const).map(([k,l])=><label key={k} className="text-xs text-[#101714]">{l}<input className={field} value={r[k]} onChange={e=>patch(r.id,k,e.target.value)} placeholder="UNKNOWN" /></label>)}
      </div>
    </div>)}
    <div className="flex flex-wrap gap-2">{categories.map(c=><button type="button" key={c} className="border rounded px-2 py-1 text-xs" onClick={()=>onChange([...rows,{id:crypto.randomUUID(),category:c,label:c,unit:'',quantity:'',price:'',source:'',date:'',region:'',uncertainty:'',basis:'ASSUMPTION'}])}>+ {c}</button>)}</div>
    <div className="grid sm:grid-cols-3 gap-3 bg-[#F7F5EF] rounded p-3"><div>Bekannte Teilsumme<br/><strong>{euro(sum.knownNetSumEur)}</strong></div><div>Gesamt netto / brutto<br/><strong>{euro(sum.totalNetEur)} / {euro(sum.totalGrossEur)}</strong></div><div>Vollständigkeit<br/><strong>{sum.completenessPct}%</strong></div></div>
    {sum.isComplete&&rows.every(r=>parseNonnegative(r.uncertainty)!==null&&Number(r.uncertainty.replace(',','.'))<=100)?<p>Dokumentierte Sensitivität: {euro(sum.sensitivityRangeEur.lowNetEur)} – {euro(sum.sensitivityRangeEur.highNetEur)} netto.</p>:<p className="text-xs">Keine belastbare Kostenspanne ohne vollständige Positionen und dokumentierte Unsicherheitsannahmen.</p>}
  </div>;
}
export const RenovationCostView:React.FC=()=>{
  const {activeProject,activeBuilding,activeComponent,upsertScenario,setActiveNav,updateBuilding}=useWorkspace();
  const component=activeComponent?.buildingId===activeBuilding?.id?activeComponent:undefined;
  const site=activeBuilding?siteKey(activeBuilding.location):'';
  const storageKey='rl-renovation-v22:'+activeProject?.id+':'+activeBuilding?.id+':'+component?.id+':'+site;
  const buildingKey='rl-renovation-building-v22:'+activeProject?.id+':'+activeBuilding?.id+':'+site;
  const initial=():Draft=>{const key=suggestCase(component);let d:Draft={caseKey:key,rows:makeRows(key,component),buildings:BUILDING_OPTIONS.map(()=>buildingRows()),scope:'',geo:{},finance:{...emptyFinance},buildingFinance:BUILDING_OPTIONS.map(()=>({...emptyFinance}))};try{const a=JSON.parse(localStorage.getItem(storageKey)||'null');const b=JSON.parse(localStorage.getItem(buildingKey)||'null');if(a&&a.rows&&a.caseKey in CASES)d={...d,caseKey:a.caseKey,rows:a.rows,finance:{...emptyFinance,...a.finance}};if(b&&Array.isArray(b.buildings)&&b.buildings.length===4)d={...d,buildings:b.buildings,scope:b.scope||'',geo:b.geo||{},buildingFinance:BUILDING_OPTIONS.map((_,i)=>({...emptyFinance,...b.buildingFinance?.[i]}))};}catch{}return d;};
  const [draft,setDraft]=useState<Draft>(initial);
  const [loaded,setLoaded]=useState(storageKey);
  const [target,setTarget]=useState('');
  const [message,setMessage]=useState('');
  const [comparison,setComparison]=useState(1);
  useEffect(()=>{setDraft(initial());setLoaded(storageKey);setTarget('');setMessage('');setComparison(1);},[storageKey]);
  useEffect(()=>{if(loaded!==storageKey)return;try{localStorage.setItem(storageKey,JSON.stringify({caseKey:draft.caseKey,rows:draft.rows,finance:draft.finance}));localStorage.setItem(buildingKey,JSON.stringify({buildings:draft.buildings,scope:draft.scope,geo:draft.geo,buildingFinance:draft.buildingFinance}));}catch{setMessage('Lokale Speicherung nicht möglich. Bitte CSV exportieren.');}},[draft,loaded,storageKey,buildingKey]);
  const scenarios=useMemo(()=>activeProject?.scenarios.filter(s=>s.componentId===component?.id)??[],[activeProject,component]);
  if(!activeProject||!activeBuilding)return <p>Bitte zuerst Projekt und Gebäude auswählen.</p>;
  if(loaded!==storageKey)return <p>Gebäudekontext wird geladen…</p>;
  const sums=draft.buildings.map((r,i)=>estimateRows(r,numberInput(draft.buildingFinance[i].vat)??NaN));
  const componentSum=estimateRows(draft.rows,numberInput(draft.finance.vat)??NaN);
  const selected=scenarios.find(s=>s.id===target);
  const saveBudgets=()=>{const old=activeBuilding.reportBudgets?.site===site?activeBuilding.reportBudgets.components:{};const components={...old};if(component)components[component.id]={name:component.name,rows:draft.rows,inputs:draft.finance};updateBuilding(activeProject.id,activeBuilding.id,{reportBudgets:{site,date:new Date().toISOString(),scope:draft.scope,components,building:BUILDING_OPTIONS.map((name,i)=>({name,rows:draft.buildings[i],inputs:draft.buildingFinance[i]}))}},'QA-08 Kostenentwürfe für Bericht gespeichert; Budgetarten nicht addieren.');setMessage('Kostenentwürfe für Bericht gespeichert. QA-07 bei Restkostenänderung erneut prüfen und versionieren.');};
  const transfer=()=>{
    if(!selected||!component)return;
    const prefix='renovation-v22-'+component.id+'-';
    if(!componentSum.isComplete){setMessage('Unvollständige Kostenpositionen – erst Quelle, Preis, Datum, Region und Menge prüfen.');return;}
    const items=draft.rows.map(r=>({...toCostItem(r),id:prefix+r.id}));
    if(selected.costItems.some(i=>i.id.startsWith(prefix))) {setMessage('Positionen dieses Moduls sind bereits vorhanden. Bitte im Compass bearbeiten; kein doppelter Import.');return;}
    if(!window.confirm('Kostenpositionen zusätzlich in das gewählte Szenario übernehmen? Überschneidungen mit bestehenden Positionen vorher prüfen.'))return;
    upsertScenario(activeProject.id,{...selected,costItems:[...selected.costItems,...items],overallTechnicalStatus:selected.overallTechnicalStatus==='EXCLUDED'?'EXCLUDED':'UNKNOWN',technicalSummaryRationale:'Neue Kosten-/Maßnahmenhypothese; fachliche Neubewertung erforderlich. Vorhandene Ausschlüsse bleiben bestehen.'},'V2.2 Kostenvorschlag übernommen; fachliche Freigabe offen.');
    setMessage('Positionen übernommen. Im Compass auf Doppelzählung, Umfang und Fachprüfung kontrollieren.');
  };
  return <div className="space-y-5">
    <header className="bg-[#063D2F] text-white rounded-lg p-6"><p className="text-[#E5C780] text-xs">V2.2 · Entwicklungsstand · keine Fachfreigabe</p><h1 className="text-2xl font-bold">Renovation &amp; Cost Intelligence</h1><p>Von der Gebäudeadresse über die Schadens- und Materialanalyse bis zur individuell kalkulierten Sanierungsentscheidung – nachvollziehbar, ressourcenschonend und mit transparenten Kosten.</p><p className="mt-2 text-sm">{activeBuilding.location.street} {activeBuilding.location.houseNumber}, {activeBuilding.location.postalCode} {activeBuilding.location.city} · Baujahr {activeBuilding.profile.constructionYear??'UNKNOWN'} · {activeProject.isDemo?'DEMO':'REAL'}</p></header>
    <section className={panel}><h2 className="font-bold text-lg">1 · Standort &amp; Prüfbedarf</h2><button className={button} onClick={()=>setActiveNav('building_intelligence')}>GIS-Karte / Building Intelligence öffnen</button>
    <div className="grid md:grid-cols-2 gap-3">{geoFields.map(k=><label key={k} className="text-sm">{k}<textarea className={field} value={draft.geo[k]??''} onChange={e=>setDraft(d=>({...d,geo:{...d.geo,[k]:e.target.value}}))} placeholder="UNKNOWN – Quelle, Datum, Ergebnis und ggf. Gutachten eintragen" /></label>)}</div>
    <p className="text-xs">Freie Notizen ergänzen die strukturierte Standort-Evidenz. GIS-Daten und Fachgutachten bleiben getrennt.</p>
    <div className="space-y-2">{(Object.keys(RISK_SOURCES) as RiskKey[]).map(k=><div key={k} className="border rounded p-2 text-sm"><strong>{RISK_SOURCES[k].label}</strong> · {riskStatus(activeBuilding.siteRiskEvidence?.find(e=>e.key===k),activeBuilding.location)}<p>{RISK_SOURCES[k].measure}</p><button className={button} onClick={()=>{if(!window.confirm('Prüfposition zur gewählten Gebäudevariante hinzufügen? Leistungsüberschneidungen mit der Planung prüfen. Preis und Menge bleiben UNKNOWN.'))return;setDraft(d=>({...d,buildings:d.buildings.map((rows,i)=>i===comparison?appendRiskCosts(rows,k):rows)}));setMessage('Prüfposition in '+BUILDING_OPTIONS[comparison]+' übernommen.');}}>Prüfposition in {BUILDING_OPTIONS[comparison]} übernehmen</button></div>)}</div>{message&&<p role="status">{message}</p>}
    {activeBuilding.climateRisks.map(r=><p key={r.id} className="text-sm">{r.label}: {r.hazardClass} ({r.availabilityStatus}) · {r.sourceName}</p>)}
    {activeBuilding.profile.potentialPollutantHints.map((h,i)=><p key={i} className="text-sm text-[#76551C]">Verdacht: {h}</p>)}</section>
    <section className={panel}><h2 className="font-bold text-lg">2 · Bauteil und Maßnahmenvorschlag</h2><p>{component?.name??'Kein Bauteil ausgewählt'} · {component?.conditionNote??'Keine Sichtbeobachtung'}</p>{component?.hypotheses.some(h=>h.status==='UNCONFIRMED_AI')&&<p className="text-xs bg-[#F7F5EF] p-2 rounded">KI-Material- und Bildhypothesen sind unbestätigt. Kostenfall wird aus manuell bestätigter Bauteilkategorie und Sichtnotiz vorgeschlagen, nicht aus KI-Materialhypothesen. Fachprüfung vor Maßnahmen.</p>}
    <div className="flex flex-wrap gap-2">{component?.photos.slice(0,4).map(p=><img key={p.id} src={p.url} alt={p.caption} className="w-28 h-20 object-cover rounded" />)}</div>
    <div className="flex gap-2 flex-wrap"><button className={button} onClick={()=>setActiveNav('smart_scanner')}>Fotoanalyse</button><button className={button} onClick={()=>setActiveNav('product_twin')}>Bauteildaten</button></div>
    <label className="text-sm">Falltyp (regelbasierter Vorschlag, manuell korrigierbar)<select className={field} value={draft.caseKey} onChange={e=>{const k=e.target.value as CaseKey;if(draft.rows.some(r=>r.price||r.source)&&!window.confirm('Falltyp wechseln und vorhandene Kosteneingaben ersetzen?'))return;setDraft(d=>({...d,caseKey:k,rows:makeRows(k,component)}));}}>{Object.entries(CASES).map(([k,c])=><option key={k} value={k}>{c.label}</option>)}</select></label>
    <p className="bg-[#F7F5EF] p-3 rounded">{CASES[draft.caseKey].check}</p><p className="text-xs">Mengen aus dem Product Twin sind Startannahmen; je Leistung prüfen. Preise müssen mit Quelle, Datum und Region eingegeben werden.</p>
    {component&&<div className="border rounded p-3 space-y-2"><strong>Schadstoff-Prüfkosten (QA-05)</strong><p className="text-xs">Nur Untersuchungspositionen; Abfallweg und Sanierung erst nach fachlicher Bewertung. Mengen und Preise bleiben UNKNOWN.</p>{(Object.keys(HAZARDS) as HazardKey[]).map(h=><div key={h} className="flex flex-wrap gap-2 items-center"><span>{HAZARDS[h].label}</span><button className={button} onClick={()=>{if(!window.confirm('Prüfposition ergänzen? Überschneidungen prüfen.'))return;setDraft(d=>({...d,rows:appendHazardCosts(d.rows,h,component.id)}));}}>Prüfkosten ergänzen</button></div>)}</div>}
    <PriceSourcesPanel onApply={(price,source)=>setDraft(d=>({...d,rows:[...d.rows,{id:crypto.randomUUID(),category:'OTHER',label:'Indexierter Richtpreis – Leistung ergänzen',unit:'',quantity:'',price:String(price),source,date:'',region:'',uncertainty:'',basis:'INDEXED_ESTIMATE'}]}))}/>
    <Rows rows={draft.rows} vat={numberInput(draft.finance.vat)??NaN} onChange={rows=>setDraft(d=>({...d,rows}))}/>
    <CostFinancePanel value={draft.finance} onChange={finance=>setDraft(d=>({...d,finance}))} capex={componentSum.totalNetEur}/>
    <div className="flex flex-wrap gap-2"><button className={button} onClick={()=>exportCsv('bauteil-kosten.csv',draft.rows,component?.name??activeBuilding.name,CASES[draft.caseKey].label)}>CSV für Excel</button><button className={button} onClick={()=>setActiveNav('decision_compass')}>Compass öffnen</button></div>
    <label className="text-sm">In vorhandenes 5R-Szenario übernehmen<select className={field} value={target} onChange={e=>setTarget(e.target.value)}><option value="">Szenario wählen</option>{scenarios.map(s=><option key={s.id} value={s.id}>{s.name} ({euro(calculateScenarioCosts(s).totalNetEur)})</option>)}</select></label>
    <button className={button+' disabled:opacity-40'} disabled={!selected} onClick={transfer}>Kostenpositionen ergänzen</button>{message&&<p role="status">{message}</p>}
    <p className="text-xs">Fallbudget: {euro(componentSum.totalNetEur)} netto. Technische Eignung und Schadstofffreigabe nicht durch Kosten bestimmt.</p></section>
    <section className={panel}><h2 className="font-bold text-lg">3 · Gebäudeweite Varianten – Sanieren oder neu bauen</h2><label className="text-sm">Gemeinsamer Leistungsumfang, Nutzfläche, Qualitätsziel und Zeitbezug<textarea className={field} value={draft.scope} onChange={e=>setDraft(d=>({...d,scope:e.target.value}))} placeholder="Vergleichsgrundlage dokumentieren"/></label>
    <div className="grid md:grid-cols-2 gap-2">{BUILDING_OPTIONS.map((n,i)=><button key={n} className={'p-3 text-left rounded border '+(comparison===i?'border-[#C6A45A] bg-[#F7F5EF]':'border-[#101714]/10')} onClick={()=>setComparison(i)}><strong>{n}</strong><br/>{euro(sums[i].totalNetEur)} netto · {sums[i].completenessPct}%</button>)}</div>
    <h3 className="font-semibold">{BUILDING_OPTIONS[comparison]}</h3><Rows rows={draft.buildings[comparison]} vat={numberInput(draft.buildingFinance[comparison].vat)??NaN} onChange={rows=>setDraft(d=>({...d,buildings:d.buildings.map((r,i)=>i===comparison?rows:r)}))}/>
    <CostFinancePanel value={draft.buildingFinance[comparison]} onChange={finance=>setDraft(d=>({...d,buildingFinance:d.buildingFinance.map((x,i)=>i===comparison?finance:x)}))} capex={sums[comparison].totalNetEur}/>
    <button className={button} onClick={()=>writeCostWorkbook([{name:component?.name??'Bauteil',rows:draft.rows,inputs:draft.finance},...BUILDING_OPTIONS.map((name,i)=>({name,rows:draft.buildings[i],inputs:draft.buildingFinance[i]}))],{project:activeProject.id,building:activeBuilding.name,scope:draft.scope,mode:activeProject.isDemo?'DEMO':'REAL'})}>Gesamtkalkulation als Excel (.xlsx) exportieren</button>
    <button className={button} onClick={()=>exportCsv('gebaeude-variante-'+comparison+'.csv',draft.buildings[comparison],BUILDING_OPTIONS[comparison],draft.scope)}>Variante als CSV exportieren</button>
    <p className="text-sm font-medium">{draft.scope.trim()&&sums.every(s=>s.isComplete)?'Investitionskostenvergleich möglich. Keine finale Empfehlung: technische und ökologische Gleichwertigkeit, Lebenszyklus und Fachfreigabe separat prüfen.':'Vergleich unvollständig – keine Entscheidung oder Rangfolge.'}</p>
    <p className="text-xs">Diese Einzelbudgets bleiben separat. Für QA-07 unten sind die Positionen nur als überschneidungsfreie Gebäude-Restkosten zu verwenden; bestehende Gesamtbudgets zuerst bereinigen. Der QA-06 Excel-Snapshot enthält noch nicht die QA-07-Gesamtaggregation.</p></section>
    <button className={button} onClick={saveBudgets}>Aktuelle Kostenentwürfe für Bericht speichern</button>{message&&<p role="status">{message}</p>}
    <BuildingDecisionPanel extras={draft.buildings}/>
  </div>;
};
