import {z} from 'zod';
const id=z.string().min(1).max(200);
const entity=z.object({id}).passthrough();
const owned=entity.extend({projectId:id});
const building=owned.extend({location:z.object({}).passthrough(),geometry:z.object({}).passthrough(),profile:z.object({}).passthrough(),zones:z.array(entity),climateRisks:z.array(entity),environmentalRisks:z.array(entity)});
const component=owned.extend({buildingId:id,layers:z.array(entity),dimensions:z.object({}).passthrough(),observations:z.record(z.string(),z.unknown()),hypotheses:z.array(entity),photos:z.array(entity),documentIds:z.array(id),technicalProofs:z.array(z.string()),openInspectionRequirements:z.array(z.string())});
const scenario=owned.extend({componentId:id,costItems:z.array(entity),technicalConstraints:z.array(entity),environmentalImpact:z.object({}).passthrough(),requiredTests:z.array(z.string())});
const project=entity.extend({name:z.string(),isDemo:z.boolean(),buildings:z.array(building),components:z.array(component),scenarios:z.array(scenario),documents:z.array(entity),inspectionTasks:z.array(entity),decisions:z.array(owned.extend({componentId:id})),mcdaWeights:z.object({technicalSuitability:z.number(),economicViability:z.number(),environmentalImpact:z.number(),resourcePotential:z.number(),timeEffort:z.number(),dataQuality:z.number()})});
const schema=z.object({projects:z.array(project).min(1).max(1000),materials:z.array(entity),dataSources:z.array(entity),auditEvents:z.array(entity),reports:z.array(owned),currentUser:entity,activeProjectId:z.string(),activeBuildingId:z.string(),activeComponentId:z.string(),persistenceMode:z.literal('LOCAL_SERVER_AND_BROWSER')});
export function validateWorkspace(value:unknown):boolean{
 const parsed=schema.safeParse(value);
 if(!parsed.success)return false;
 const unique=(items:{id:string}[])=>new Set(items.map(x=>x.id)).size===items.length;
 const {projects}=parsed.data;
 if(!unique(projects))return false;
 for(const p of projects){
  if(![p.buildings,p.components,p.scenarios,p.decisions].every(unique))return false;
  const buildings=new Set(p.buildings.map(b=>b.id));
  const components=new Set(p.components.map(c=>c.id));
  if(p.buildings.some(b=>b.projectId!==p.id)||p.components.some(c=>c.projectId!==p.id||!buildings.has(c.buildingId))||[...p.scenarios,...p.decisions].some(s=>s.projectId!==p.id||!components.has(s.componentId)))return false;
 }
 return true;
}
