import type { Component, CostCategory, CostItem, Scenario } from '../types/resourceloop';
import { calculateScenarioCosts, calculateComponentQuantities } from './calculations';
import { numberInput,validPriceDate,type PriceBasis } from './economics';

export const CASES = {
  moisture: { label: 'Feuchtigkeit / Wassereintritt', check: 'Ursache, Feuchtemessung und Abdichtung fachlich prüfen; keine automatische Diagnose.', rows: [['SURVEY','Feuchtigkeitsdiagnostik','Psch'],['REPAIR','Bedingte Abdichtung','m²'],['LABOR','Trocknung und Wiederherstellung','m²']] },
  facade: { label: 'Fassade / Fenster – sichtbare Schäden', check: 'Dichtheit, Anschlüsse, Befestigung, Schadstoffnachweise und technische Eignung prüfen.', rows: [['SURVEY','Bestands- und Funktionsprüfung','Psch'],['REPAIR','Bedingte Reparatur / Aufarbeitung','m²'],['TESTING','Eignungs- und Dichtheitsprüfung','Psch']] },
  pollutant: { label: 'Schadstoffverdacht', check: 'Fachkundige Erkundung vor Eingriff; keine Probenahme oder Entsorgung durch KI freigeben.', rows: [['TESTING','Fachkundige Schadstofferkundung','Psch'],['DISASSEMBLY','Bedingter fachgerechter Rückbau','m²'],['DISPOSAL','Bedingte Entsorgung nach Einstufung','kg'],['INSTALLATION','Wiederherstellung','m²']] },
  structural: { label: 'Risse / Fundamentverdacht', check: 'Tragwerksplanung und Baugrundgutachten zuerst; keine Tragfähigkeitsbewertung aus Fotos.', rows: [['SURVEY','Tragwerksgutachten','Psch'],['TESTING','Baugrunduntersuchung','Psch'],['REPAIR','Bedingte Instandsetzung nach Gutachten','Psch']] },
  other: { label: 'Sonstiger Sanierungsfall', check: 'Ursache, Umfang und technische Eignung durch Fachperson klären.', rows: [['SURVEY','Bestandsuntersuchung','Psch'],['MATERIAL','Material nach Befund','m²'],['LABOR','Arbeitsleistung nach Befund','h']] }
} as const;
export type CaseKey = keyof typeof CASES;
export type PriceRow = { id: string; category: CostCategory; label: string; unit: string; quantity: string; price: string; source: string; date: string; region: string; uncertainty: string; basis?: PriceBasis };
export function suggestCase(component: Component | undefined): CaseKey {
  if (!component) return 'other';
  const note = component.conditionNote.toLowerCase();
  if (/asbest|pcb|schadstoff|pa[k]|mineralwolle/.test(note)) return 'pollutant';
  if (/fundament|setzung|tragwerk|tragend/.test(note) || component.category === 'LOAD_BEARING_STRUCTURE') return 'structural';
  if (/feucht|wasser|schimmel|undicht/.test(note)) return 'moisture';
  if (component.category === 'FACADE_ELEMENT' || component.category === 'WINDOW') return 'facade';
  return 'other';
}
export function parseNonnegative(s: string): number | null {
  return numberInput(s);
}
export function makeRows(key: CaseKey, component?: Component): PriceRow[] {
  const q=component ? calculateComponentQuantities(component) : undefined;
  return CASES[key].rows.map(([category,label,unit], i)=>({
    id:key+'-'+i,category,label,unit,quantity:unit==='Psch'?'1':unit==='m²'&&q?.valid&&q.totalNetAreaM2!==null?String(q.totalNetAreaM2):'',price:'',source:'',date:'',region:'',uncertainty:''
  }));
}
export function toCostItem(row: PriceRow): CostItem {
  const price=parseNonnegative(row.price), quantity=parseNonnegative(row.quantity), uncertainty=parseNonnegative(row.uncertainty);
  const supported=price!==null && !!row.label.trim() && !!row.unit.trim() && !!row.source.trim() && validPriceDate(row.date) && !!row.region.trim();
  return {id:row.id,category:row.category,label:row.label,unit:row.unit,quantity,unitPriceNetEur:supported?price:null,status:supported&&quantity!==null?'USER_PROVIDED':'UNKNOWN',uncertaintyPct:uncertainty!==null&&uncertainty<=100?uncertainty:undefined,priceBasis:row.basis??'ASSUMPTION',priceDate:row.date,priceRegion:row.region,sourceNote:[row.source,row.date,row.region,row.basis??'ASSUMPTION'].filter(Boolean).join(' | ')};
}
export function estimateRows(rows: PriceRow[], vat=19) {
  // Same deterministic engine as the Compass. No LLM-generated prices.
  const inputs = { costItems:rows.map(toCostItem),vatRatePct:vat,annualMaintenanceEur:null,documentedResidualValueEur:null,analysisHorizonYears:20,discountRatePct:3.5 } satisfies Pick<Scenario,'costItems'|'vatRatePct'|'annualMaintenanceEur'|'documentedResidualValueEur'|'analysisHorizonYears'|'discountRatePct'>;
  return calculateScenarioCosts(inputs as Scenario);
}
export const BUILDING_OPTIONS=['Erhalten / Reparieren','Komplettsanierung','Teilrückbau / Sanierung','Rückbau / Neubau'] as const;
export function buildingRows(): PriceRow[] {
  return [
    {id:'survey',category:'SURVEY',label:'Planung und Untersuchungen',unit:'Psch'},
    {id:'work',category:'LABOR',label:'Bau- und Sanierungsleistungen',unit:'Psch'},
    {id:'demolition',category:'DISASSEMBLY',label:'Rückbau und Entsorgung (0 nur mit Nachweis)',unit:'Psch'},
    {id:'other',category:'OTHER',label:'Nebenkosten (ohne separate Risikoreserve)',unit:'Psch'}
  ].map(r=>({...r,category:r.category as CostCategory,quantity:'1',price:'',source:'',date:'',region:'',uncertainty:''}));
}
