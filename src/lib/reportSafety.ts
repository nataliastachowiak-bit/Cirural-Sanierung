import type {Project} from '../types/resourceloop';
export function csvCell(value:unknown):string{
 if(typeof value==='number')return Number.isFinite(value)?String(value):'UNKNOWN';
 let s=value===null||value===undefined?'UNKNOWN':String(value);
 if(/^[\s\uFEFF]*[=+\-@]/.test(s)||/^[\t\r\n]/.test(s))s="'"+s;
 return '"'+s.replace(/"/g,'""')+'"';
}
export function csvRows(rows:unknown[][]):string{return '\uFEFF'+rows.map(row=>row.map(csvCell).join(',')).join('\r\n');}
export function componentDecisions(project:Project,componentId:string|undefined){
 if(!componentId||!project.components.some(c=>c.id===componentId&&c.projectId===project.id))return [];
 return project.decisions.filter(d=>d.projectId===project.id&&d.componentId===componentId).slice().sort((a,b)=>b.version-a.version||b.decisionDate.localeCompare(a.decisionDate));
}
