import type {Component,Scenario,CostCategory} from '../types/resourceloop';
import {screenPollutants} from './pollutantRegister';
export function pollutantCostCandidates(component:Component){
 const checks=screenPollutants(component).filter(p=>p.matched).map(p=>({id:p.id,category:'TESTING' as CostCategory,label:p.name+': '+p.check}));
 return [...checks,{id:'disposal-review',category:'SURVEY' as CostCategory,label:'Abfallklassifikation und Entsorgungsweg fachlich prüfen'},{id:'disposal',category:'DISPOSAL' as CostCategory,label:'Entsorgung gemäß bestätigter Klassifikation und Angebot'}];
}
export function addPollutantCost(scenario:Scenario,component:Component,candidateId:string):Scenario{
 if(scenario.componentId!==component.id||scenario.projectId!==component.projectId)return scenario;
 const candidate=pollutantCostCandidates(component).find(c=>c.id===candidateId);
 if(!candidate)return scenario;
 const id='pollutant-cost:'+encodeURIComponent(component.id)+':'+candidate.id;
 if(scenario.costItems.some(c=>c.id===id))return scenario;
 return {...scenario,costItems:[...scenario.costItems,{id,category:candidate.category,label:candidate.label,quantity:candidate.id==='disposal'?null:1,unit:'Psch',unitPriceNetEur:null,status:'UNKNOWN',sourceNote:'Manuell ausgewählte Prüf- oder Entsorgungsposition. Befund, Umfang und Preis müssen separat nachgewiesen werden.'}],requiredTests:[...new Set([...scenario.requiredTests,'Schadstoffbefunde und Entsorgungsweg fachlich klären.'])]};
}
