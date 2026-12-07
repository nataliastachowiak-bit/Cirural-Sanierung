import type {Component,Scenario,Project} from '../types/resourceloop';
export const FACADE_PROOFS=[
 {key:'structural',title:'Tragfähigkeit / Befestigung',domain:'STRUCTURAL'},
 {key:'material',title:'Schadstoff-/Materialnachweis',domain:'REQUIRED_TESTS'},
 {key:'fire',title:'Brandschutz / Systemnachweis',domain:'FIRE_PROTECTION'}
] as const;
// Conservative internal checklist for existing facade elements, not a normative approval.
export function facadeProofGaps(component:Component,scenario?:Scenario){
 if(component.category!=='FACADE_ELEMENT')return [];
 return FACADE_PROOFS.filter(p=>{
  const matching=(scenario?.technicalConstraints??[]).filter(t=>t.domain===p.domain&&t.title.trim()===p.title);
  return matching.length===0||matching.some(t=>t.status!=='PASSED'||!t.verifiedByExpert?.trim()||!t.verifiedAt?.trim()||!t.requiredEvidence?.trim());
 }).map(p=>({...p,status:'UNKNOWN' as const}));
}
export function withFacadeProofGate(component:Component,scenario:Scenario):Scenario{
 const gaps=facadeProofGaps(component,scenario);
 if(!gaps.length)return scenario;
 return {...scenario,overallTechnicalStatus:scenario.overallTechnicalStatus==='EXCLUDED'?'EXCLUDED':'EXPERT_REVIEW_REQUIRED',
 technicalConstraints:[...scenario.technicalConstraints,...gaps.filter(g=>!scenario.technicalConstraints.some(t=>t.id==='auto-proof-'+g.key)).map(g=>({id:'auto-proof-'+g.key,domain:g.domain,title:g.title,status:'UNKNOWN' as const,rationale:'Pflichtnachweis fehlt oder ist nicht fachlich bestätigt'}))],
 requiredTests:[...new Set([...scenario.requiredTests,...gaps.map(g=>g.title)])]};
}

export function withProjectFacadeProofGate(project:Project):Project{
 return {...project,scenarios:project.scenarios.map(s=>{
  const component=project.components.find(c=>c.id===s.componentId&&c.projectId===project.id);
  return component&&s.projectId===project.id?withFacadeProofGate(component,s):s;
 })};
}
