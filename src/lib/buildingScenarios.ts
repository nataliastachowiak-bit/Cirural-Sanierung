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
  selected.push(s);
  if(s.overallTechnicalStatus!=='PASSED'||s.technicalConstraints.some(t=>t.status!=='PASSED'))issues.push('Technische Prüfung offen oder ausgeschlossen: '+c.name);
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
 return {componentCount:components.length,selectedCount:selected.length,knownPartialEur:known,totalNetEur:net,issues:[...issues,...costIssues],technicalReady:allSelected&&issues.length===0,decisionReady:net!==null&&issues.length===0};
}
