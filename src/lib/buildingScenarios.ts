import {withFacadeProofGate} from './facadeProofGate';
import type {Project,Scenario} from '../types/resourceloop';
import {calculateScenarioCosts} from '../engine/calculations';
export function aggregateBuildingScenario(project:Project,buildingId:string,selection:Record<string,string>,sharedCostsReviewed:boolean,scopeConfirmed:boolean){
 const components=project.components.filter(c=>c.buildingId===buildingId);
 const issues:string[]=[];
 const selected:Scenario[]=[];
 if(!components.length)issues.push('Kein Bauteilbestand erfasst');
 for(const c of components){
  const s=project.scenarios.find(s=>s.id===selection[c.id]&&s.componentId===c.id&&s.projectId===project.id);
  if(!s){issues.push('Variante fehlt: '+c.name);continue;}
  const checked=withFacadeProofGate(c,s);
  selected.push(checked);
  if(checked.overallTechnicalStatus!=='PASSED'||checked.technicalConstraints.some(t=>t.status!=='PASSED'))issues.push('Technische Prüfung offen oder ausgeschlossen: '+c.name);
 }
 const costIssues:string[]=[];
 if(!scopeConfirmed)costIssues.push('Gebäudeumfang und zusätzliche Leistungen nicht bestätigt');
 if(!sharedCostsReviewed)costIssues.push('Gemeinschaftskosten und Überschneidungen nicht geprüft');
 const shared=new Set<string>();
 let sum=0;
 for(const s of selected){
  const cost=calculateScenarioCosts(s);
  if(cost.totalNetEur===null)costIssues.push('Kosten unvollständig: '+s.name);
  for(const {item,lineNetEur} of cost.itemBreakdown){
   if(lineNetEur===null)continue;
   if(item.id.startsWith('environment')||item.id.startsWith('env-')){
    if(shared.has(item.id)){costIssues.push('Gemeinschaftskosten doppelt: '+item.label);continue;}
    shared.add(item.id);
   }
   sum+=lineNetEur;
  }
 }
 if(!Number.isFinite(sum)||sum>1e9)costIssues.push('Berechnungsgrenze überschritten');
 const known=Number.isFinite(sum)&&sum<=1e9?Math.round(sum*100)/100:null;
 const allSelected=components.length>0&&selected.length===components.length;
 const net=allSelected&&costIssues.length===0?known:null;
 const accepted=['VERIFIED','SOURCE_DATA','USER_PROVIDED','CALCULATED'];
 const env=selected.map(s=>s.environmentalImpact);
 const valid=(v:unknown):v is number=>typeof v==='number'&&Number.isFinite(v)&&Math.abs(v)<=1e15;
 const commonBoundary=env.length>0&&env.every(e=>Boolean(e.systemBoundary?.trim())&&valid(e.serviceLifeYears)&&e.serviceLifeYears>0)&&new Set(env.map(e=>JSON.stringify([e.systemBoundary?.trim().toUpperCase(),e.serviceLifeYears]))).size===1;
 const totalIndicator=(key:'preservedMaterialKg'|'expectedWasteKg'|'ghgEmissionsKgCo2e')=>{
  if(!allSelected||!scopeConfirmed||!sharedCostsReviewed||!env.every(e=>accepted.includes(e.status)&&valid(e[key])&&(key==='ghgEmissionsKgCo2e'||e[key]!>=0)))return null;
  if(key==='ghgEmissionsKgCo2e'&&(!commonBoundary||!env.every(e=>Boolean(e.functionalEquivalenceNote?.trim()))))return null;
  const sum=env.reduce((n,e)=>n+e[key]!,0);
  return valid(sum)?Math.round(sum*100)/100:null;
 };
 const preservedKg=totalIndicator('preservedMaterialKg'),wasteKg=totalIndicator('expectedWasteKg'),ghgKg=totalIndicator('ghgEmissionsKgCo2e');
 const environmentalIssues=[...(preservedKg===null?['Materialerhalt nicht vollständig belegt']:[]),...(wasteKg===null?['Abfallmenge nicht vollständig belegt']:[]),...(ghgKg===null?['CO₂-Bilanz oder gemeinsame Systemgrenze/Nutzungsdauer fehlt']:[])];
 return {preservedKg,wasteKg,ghgKg,environmentalIssues,componentCount:components.length,selectedCount:selected.length,knownPartialEur:known,totalNetEur:net,issues:[...issues,...costIssues],technicalReady:allSelected&&issues.length===0,decisionReady:net!==null&&issues.length===0};
}
