import {applyWorkbookLayout} from './workbookLayout';
import * as XLSX from 'xlsx';
import type {Scenario} from '../types/resourceloop';
import {calculateScenarioCosts} from '../engine/calculations';
import {analyzeInvestment} from './investmentAnalysis';
const v=(x:number|null|undefined)=>typeof x==='number'&&Number.isFinite(x)?x:'UNKNOWN';
export function createCostWorkbook(scenarios:Scenario[],projectName:string,componentName:string,isDemo:boolean){
 const wb=XLSX.utils.book_new();
 const summary:(string|number)[][]=[['Projekt','Bauteil','Datenart','Variante','Netto EUR','Brutto EUR','Bekannte Teilsumme EUR','Vollständigkeit %','LCC EUR','Untergrenze EUR','Obergrenze EUR','Technischer Status','Offene Prüfanforderungen']];
 const items:(string|number)[][]=[['Variante','Position','Kategorie','Menge','Einheit','Einzelpreis netto EUR','Positionskosten netto EUR','Status','Unsicherheit %','Quellenhinweis','Preisart','Region','Preisstand','Basispreis','Basisindex','Zielindex','Indexreihe','Preisquelle']];
 const investments:(string|number)[][]=[['Variante','Reserve %','Reserve EUR','Budget EUR','Referenzinvestition EUR','Referenzverbrauch kWh/a','Szenarioverbrauch kWh/a','Energiepreis EUR/kWh','Einsparung kWh/a','Einsparung EUR/a','Mehrinvestition EUR','Einfache Amortisation Jahre','Annahmenquelle']];
 for(const s of scenarios){
  const c=calculateScenarioCosts(s);
  summary.push([projectName,componentName,isDemo?'DEMO':'REAL',s.name,v(c.totalNetEur),v(c.totalGrossEur),v(c.knownNetSumEur),c.completenessPct,v(c.lifecycleCostNetEur),v(c.sensitivityRangeEur.lowNetEur),v(c.sensitivityRangeEur.highNetEur),s.overallTechnicalStatus,s.requiredTests.join('; ')]);
  for(const {item,lineNetEur} of c.itemBreakdown){const p=item.priceEvidence;items.push([s.name,item.label,item.category,v(item.quantity),item.unit,v(item.unitPriceNetEur),v(lineNetEur),item.status,v(item.uncertaintyPct),item.sourceNote??'',p?.kind??'UNKNOWN',p?.region??'',p?.priceDate??'',v(p?.basePrice),v(p?.baseIndex),v(p?.targetIndex),p?.indexSeriesRef??'',p?.sourceRef??'']);}
  const i=s.investmentInputs;if(i){const a=analyzeInvestment(s,i);investments.push([s.name,v(i.reservePct),v(a.reserve),v(a.budget),v(i.baselineScenarioCostEur),v(i.baselineEnergyKwh),v(i.scenarioEnergyKwh),v(i.energyPriceEurKwh),v(a.energySavingsKwh),v(a.annualSavingsEur),v(a.incrementalInvestmentEur),v(a.simpleEnergyPaybackYears),i.sourceRef]);}
 }
 for(const [name,rows] of [['Varianten',summary],['Kostenpositionen',items],['Wirtschaftlichkeit',investments]] as const){
  const ws=XLSX.utils.aoa_to_sheet(rows);applyWorkbookLayout(ws,rows);XLSX.utils.book_append_sheet(wb,ws,name);
 }
 return wb;
}
