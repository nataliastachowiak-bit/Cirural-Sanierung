import type {Project} from '../types/resourceloop';
export function resolveBuildingSelection(project:Project|undefined,buildingId?:string,componentId?:string){
 const buildings=project?.buildings.filter(b=>b.projectId===project.id)??[];
 const building=buildings.find(b=>b.id===buildingId)??buildings[0];
 const components=building?project!.components.filter(c=>c.projectId===project!.id&&c.buildingId===building.id):[];
 const component=components.find(c=>c.id===componentId)??components[0];
 return {building,component};
}
