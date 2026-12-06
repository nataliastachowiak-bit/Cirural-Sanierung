import type {BuildingComparisonBasis,Project,McdaWeights} from '../types/resourceloop';
import {aggregateBuildingScenario} from './buildingScenarios';
export const buildingLabels=['Bestand erhalten','Komplettsanierung','Teilrückbau','Neubau'] as const;
export const emptyBasis:BuildingComparisonBasis={residualNetEur:null,residualSource:'',durationDays:null,durationSource:'',functionalScope:'',priceBasis:'',environmentalCoverageSource:''};
export function evaluateBuildingDecision(project:Project,buildingId:string,plans:Record<string,Record<string,string>>,bases:Record<string,BuildingComparisonBasis>,reviewed:Record<string,boolean>,scope:Record<string,boolean>,weights:McdaWeights){
 const keys=['technicalSuitability','economicViability','environmentalImpact','resourcePotential','timeEffort','dataQuality'] as const;
 const weightSum=keys.reduce((n,k)=>n+weights[k],0);
 const validWeights=keys.every(k=>Number.isFinite(weights[k])&&weights[k]>=0&&weights[k]<=100)&&weightSum>0;
 const finite=(v:unknown,max:number):v is number=>typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=max;
 const rows=buildingLabels.map(name=>{
  const selection=plans[name]??{},basis=bases[name]??emptyBasis;
  const a=aggregateBuildingScenario(project,buildingId,selection,!!reviewed[name],!!scope[name]);
  const issues=[...a.issues,...a.environmentalIssues];
  const restValid=finite(basis.residualNetEur,1e9)&&!!basis.residualSource.trim();
  const total=a.totalNetEur!==null&&restValid?a.totalNetEur+basis.residualNetEur!:null;
  const net=finite(total,1e9)?Math.round(total*100)/100:null;
  if(net===null)issues.push('Restkosten oder vollständige Gesamtkosten fehlen');
  if(!basis.functionalScope.trim()||!basis.priceBasis.trim())issues.push('Funktionale Vergleichsbasis oder Preisstand fehlt');
  if(!basis.environmentalCoverageSource.trim())issues.push('Umweltbilanz-Abdeckung einschließlich Restleistungen nicht belegt');
  if(weights.timeEffort>0&&(!finite(basis.durationDays,36500)||!basis.durationSource.trim()))issues.push('Gebäudezeitplan fehlt');
  const selected=project.scenarios.filter(s=>Object.values(selection).includes(s.id)&&project.components.some(c=>c.id===s.componentId&&c.buildingId===buildingId&&selection[c.id]===s.id));
  const signature=JSON.stringify([basis.functionalScope.trim(),basis.priceBasis.trim(),selected[0]?.environmentalImpact.systemBoundary?.trim().toUpperCase(),selected[0]?.environmentalImpact.serviceLifeYears]);
  return {name,net,ghg:a.ghgKg,preserved:a.preservedKg,duration:basis.durationDays,issues,signature,score:null as number|null,rank:null as number|null};
 });
 const reasons:string[]=[];
 if(!validWeights)reasons.push('Ungültige Gewichtungen');
 if(rows.some(r=>r.issues.length))reasons.push('Mindestens eine Gebäudevariante ist nicht vollständig geprüft');
 if(new Set(rows.map(r=>r.signature)).size!==1)reasons.push('Funktion, Preisbasis, CO₂-Systemgrenze oder Nutzungsdauer unterscheiden sich');
 if(new Set(buildingLabels.map(n=>JSON.stringify(Object.entries(plans[n]??{}).sort()))).size!==buildingLabels.length)reasons.push('Doppelte Bauteilkombinationen: unterschiedliche Konzepte müssen nachvollziehbar sein');
 if(reasons.length===0){
  const norm=(v:number,vs:number[],lower:boolean)=>{const min=Math.min(...vs),max=Math.max(...vs);return min===max?100:(lower?(max-v):(v-min))/(max-min)*100;};
  for(const row of rows){
   const scores=[100,norm(row.net!,rows.map(r=>r.net!),true),norm(row.ghg!,rows.map(r=>r.ghg!),true),norm(row.preserved!,rows.map(r=>r.preserved!),false),weights.timeEffort>0?norm(row.duration!,rows.map(r=>r.duration!),true):0,100];
   row.score=Math.round(scores.reduce((n,v,i)=>n+v*weights[keys[i]],0)/weightSum*10)/10;
  }
  const ranked=[...rows].sort((a,b)=>b.score!-a.score!);
  ranked.forEach((row,i)=>row.rank=i>0&&row.score===ranked[i-1].score?ranked[i-1].rank:i+1);
 }
 return {rows,reasons,available:reasons.length===0};
}
