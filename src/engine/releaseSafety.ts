import type {WorkspaceState,Project} from '../types/resourceloop';
export const MAX_WORKSPACE_BYTES=16*1024*1024;
export function localHost(host:string|undefined,port:number){return !!host&&['127.0.0.1:'+port,'localhost:'+port,'[::1]:'+port].includes(host.toLowerCase());}
export function localOrigin(origin:string|undefined,host:string|undefined){return !origin||origin==='http://'+host;}
export function selectBuildingComponent(p:Project|undefined,buildingId:string|undefined,componentId:string|undefined){const items=p?.components.filter(c=>c.buildingId===buildingId&&c.projectId===p.id)??[];return items.find(c=>c.id===componentId)??items[0];}
const obj=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==='object'&&!Array.isArray(x);
const strings=(x:unknown)=>typeof x==='string'&&x.length>0;
const arr=(x:unknown):x is unknown[]=>Array.isArray(x);
const unique=(x:unknown[])=>x.every(v=>obj(v)&&strings(v.id))&&new Set(x.map(v=>(v as Record<string,unknown>).id)).size===x.length;
export function validWorkspace(x:unknown):x is WorkspaceState{
 if(!obj(x)||!arr(x.projects)||!unique(x.projects)||!arr(x.materials)||!arr(x.dataSources)||!arr(x.auditEvents)||!arr(x.reports)||!obj(x.currentUser)||typeof x.currentUser.name!=='string'||typeof x.activeProjectId!=='string'||typeof x.activeBuildingId!=='string'||typeof x.activeComponentId!=='string')return false;
 for(const p of x.projects){
  if(!obj(p)||typeof p.isDemo!=='boolean'||!strings(p.name)||!arr(p.buildings)||!unique(p.buildings)||!arr(p.components)||!unique(p.components)||!arr(p.scenarios)||!unique(p.scenarios)||!arr(p.decisions)||!arr(p.documents)||!arr(p.inspectionTasks)||!obj(p.mcdaWeights))return false;
  const buildings=new Set(p.buildings.map(b=>(b as Record<string,unknown>).id));
  for(const b of p.buildings){if(!obj(b)||b.projectId!==p.id||!obj(b.location)||!obj(b.geometry)||!obj(b.profile)||!arr(b.climateRisks)||!arr(b.environmentalRisks)||!arr(b.zones))return false;}
  const components=new Set(p.components.map(c=>(c as Record<string,unknown>).id));
  for(const c of p.components){if(!obj(c)||c.projectId!==p.id||!buildings.has(c.buildingId)||!obj(c.dimensions)||!arr(c.layers)||!arr(c.photos)||!arr(c.hypotheses)||!obj(c.observations)||!arr(c.documentIds)||!arr(c.openInspectionRequirements))return false;}
  for(const s of p.scenarios){if(!obj(s)||s.projectId!==p.id||!components.has(s.componentId)||!arr(s.costItems)||!arr(s.technicalConstraints)||!obj(s.environmentalImpact)||!arr(s.requiredTests))return false;}
 }
 return true;
}
export function safeModel(raw:string|undefined){const m=raw?.trim();return m&&/^gemini-[a-zA-Z0-9.-]+$/.test(m)?m:null;}
export function externalAiAllowed(enabled:string|undefined,consent:string|undefined){return enabled==='true'&&consent==='acknowledged';}
