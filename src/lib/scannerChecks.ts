import type { Component, Scenario } from '../types/resourceloop';
export function scannerChecks(scan:{materialHints:string[];visibleDamages:string[];uncertainties:string[];requiredFollowUpQuestions:string[]}):string[]{
 const text=[...scan.materialHints,...scan.visibleDamages,...scan.uncertainties,...scan.requiredFollowUpQuestions].join(' ').toLowerCase();
 const checks=[...scan.requiredFollowUpQuestions];
 if(/asbest|pcb|schadstoff|pollutant/.test(text))checks.push('Schadstoffverdacht fachlich abklären; gegebenenfalls Laboranalyse.');
 if(/korrosion|corrosion|rost/.test(text))checks.push('Material- und Korrosionszustand fachlich prüfen.');
 if(/riss|crack/.test(text))checks.push('Risse fachtechnisch untersuchen.');
 if(/feucht|moisture|damp/.test(text))checks.push('Feuchteursache und Feuchtegehalt fachlich prüfen.');
 if(scan.materialHints.length)checks.push('Materialhypothesen anhand geeigneter Nachweise überprüfen.');
 return [...new Set(checks.map(s=>s.trim()).filter(Boolean))];
}
export function addComponentCheckCost(scenario:Scenario,component:Component,check:string):Scenario{
 if(scenario.componentId!==component.id||!component.openInspectionRequirements.includes(check))return scenario;
 const id='component-check:'+encodeURIComponent(component.id)+':'+encodeURIComponent(check);
 if(scenario.costItems.some(c=>c.id===id))return scenario;
 return {...scenario,requiredTests:[...new Set([...scenario.requiredTests,check])],costItems:[...scenario.costItems,{id,category:'TESTING',label:check,quantity:1,unit:'Psch',unitPriceNetEur:null,status:'UNKNOWN',sourceNote:'Offene Bauteilprüfung; fachliche Relevanz und Preisnachweis erforderlich.'}]};
}
