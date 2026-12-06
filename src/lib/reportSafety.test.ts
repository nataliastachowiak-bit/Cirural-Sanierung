import {describe,it,expect} from 'vitest';
import {csvCell,csvRows,componentDecisions} from './reportSafety';
import {createDemoSeed} from '../data/demoSeed';
import type {DecisionSnapshot} from '../types/resourceloop';
describe('QA-08 report safety',()=>{
 it('neutralizes formula-like strings',()=>{for(const s of ['=1+1','+1','-1','@SUM(A1)','  =1','\t=1','\r=1','\n=1'])expect(csvCell(s).startsWith('"\'')).toBe(true);});
 it('quotes delimiter, newline and quote characters',()=>expect(csvCell('A,"B"\nC')).toBe('"A,""B""\nC"'));
 it('keeps negative numbers numeric and unknown values explicit',()=>{expect(csvCell(-12)).toBe('-12');expect(csvCell(NaN)).toBe('UNKNOWN');expect(csvCell(null)).toBe('"UNKNOWN"');});
 it('serializes a UTF-8 BOM and CRLF rows',()=>expect(csvRows([['A','B'],[1,2]])).toBe('\uFEFF"A","B"\r\n1,2'));
 it('filters decision history by project and component and orders versions',()=>{const p=createDemoSeed().projects[0],c=p.components[0];const d=(id:string,version:number,projectId=p.id,componentId=c.id)=>({id,version,projectId,componentId,decisionDate:'2026-12-06'}) as DecisionSnapshot;const project={...p,decisions:[d('old',1),d('foreign',9,'foreign'),d('other',10,p.id,'other'),d('new',2)]};expect(componentDecisions(project,c.id).map(x=>x.id)).toEqual(['new','old']);expect(componentDecisions(project,undefined)).toEqual([]);});
});
