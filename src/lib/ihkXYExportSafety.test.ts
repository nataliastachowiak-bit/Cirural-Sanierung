import {describe,it,expect} from 'vitest';
import * as XLSX from 'xlsx';
import {createDemoSeed} from '../data/demoSeed';
import {withProjectFacadeProofGate,FACADE_PROOFS,projectProofCounts} from './facadeProofGate';
import {createRenovationPdf} from './renovationPdf';
import {createCostWorkbook} from './costWorkbook';
import {appendBuildingSheets,buildingReport} from './buildingReport';
import {aggregateBuildingScenario} from './buildingScenarios';
import type {Project,Scenario,CostItem} from '../types/resourceloop';
const seed=createDemoSeed().projects[0];
const cases=[['X',7000,5000,8500,5500,47000,56500],['Y',7200,4800,8700,5300,48000,57500]] as const;
for(const [id,p1,e1,p2,e2,total1,total2] of cases){
 const component={...seed.components[0],category:'FACADE_ELEMENT' as const,name:'IHK Fassade '+id,dimensions:{lengthM:2,heightM:2,openingAreaM2:0,quantityCount:6,unitLabel:'Stk'},layers:[],technicalProofs:[],openInspectionRequirements:[]};
 const building=seed.buildings.find(b=>b.id===component.buildingId)!;
 const item=(label:string,quantity:number,price:number|null):CostItem=>({id:label,category:'OTHER',label,quantity,unit:'Stk',unitPriceNetEur:price,status:price===null?'UNKNOWN':'USER_PROVIDED',sourceNote:'synthetic'});
 const codes=['R1_KEEP','R2_REPAIR_REUSE','R3_REFURBISH','R4_REMANUFACTURE','R5_RECYCLE'] as const;
 const scenarios:Scenario[]=codes.map((strategyCode,i)=>({...seed.scenarios[0],id:id+'-'+i,projectId:seed.id,componentId:component.id,name:strategyCode,strategyCode,overallTechnicalStatus:'PASSED',technicalConstraints:[],requiredTests:[],costItems:i===1?[item('Elemente',6,p1),item('Nebenleistungen',1,e1)]:i===2?[item('Elemente',6,p2),item('Nebenleistungen',1,e2)]:[item('Kosten fehlen',6,null)]}));
 const project:Project={...seed,name:'IHK '+id,components:[component],buildings:[building],scenarios,decisions:[]};
 describe('X/Y export safety '+id,()=>{
 it('PDF never reports raw PASSED status and names all missing evidence',()=>{
 const pdf=createRenovationPdf(project,building,component).output();
 expect(pdf).not.toContain('Technik=PASSED');
 expect(pdf).toContain('EXPERT_REVIEW_REQUIRED');
 for(const proof of FACADE_PROOFS)expect(pdf).toContain(proof.title);
 expect(projectProofCounts(project,building.id)).toEqual({unique:3,variantRequirements:15});
 expect(projectProofCounts(withProjectFacadeProofGate(project),building.id)).toEqual({unique:3,variantRequirements:15});
 expect(pdf).toContain('Eindeutige offene Nachweise: 3');
 expect(pdf).toContain('Variantenbezogene');
 });
 it('workbook preserves numeric net totals and explicit safety statuses',()=>{
 const checked=withProjectFacadeProofGate(project);
 const wb=createCostWorkbook(checked.scenarios,project.name,component.name,true);
 appendBuildingSheets(wb,project,building);
 const rt=XLSX.read(XLSX.write(wb,{type:'array',bookType:'xlsx'}),{type:'array'});
 const rows=XLSX.utils.sheet_to_json(rt.Sheets.Varianten,{header:1}) as unknown[][];
 expect(rows.slice(1).map(r=>r[4])).toEqual(['UNKNOWN',total1,total2,'UNKNOWN','UNKNOWN']);
 expect(rows.slice(1).every(r=>r[11]==='EXPERT_REVIEW_REQUIRED')).toBe(true);
 const context=XLSX.utils.sheet_to_json(rt.Sheets.Gebaeudekontext,{header:1}) as unknown[][];
 expect(context[1].slice(4,6)).toEqual([3,15]);
 const plan=JSON.stringify(XLSX.utils.sheet_to_json(rt.Sheets.Pruefplan,{header:1}));
 for(const proof of FACADE_PROOFS)expect(plan).toContain(proof.title);
 const report=buildingReport(project,building);
 expect(report.mcda.every(m=>!m.result.canProduceFinalRanking)).toBe(true);
 });
 it('building aggregation blocks unverified technical status without changing source',()=>{
 const r=aggregateBuildingScenario(project,building.id,{[component.id]:scenarios[1].id},true,true);
 expect(r.technicalReady).toBe(false);expect(r.decisionReady).toBe(false);
 expect(project.scenarios.every(s=>s.overallTechnicalStatus==='PASSED'&&s.technicalConstraints.length===0)).toBe(true);
 });
 });
}
