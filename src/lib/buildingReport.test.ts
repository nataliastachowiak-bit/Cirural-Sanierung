import {describe,it,expect} from 'vitest';
import * as XLSX from 'xlsx';
import {createDemoSeed} from '../data/demoSeed';
import {createCostWorkbook} from './costWorkbook';
import {appendBuildingSheets,buildingReport} from './buildingReport';
import {emptyBasis,buildingLabels} from './buildingDecision';
import type {Project,Building,Component} from '../types/resourceloop';
const seed=createDemoSeed().projects[0];
const original=seed.buildings[0];
const c:Component={...seed.components[0],id:'scoped-c',projectId:seed.id,buildingId:original.id,name:'Scoped component',materialEvidence:[{id:'e',kind:'LAB',parameter:'=1+1',result:'UNKNOWN',unit:'mg/kg',sourceRef:'Synthetic lab',sampleRef:'S1',recordedAt:'2026-12-06',status:'USER_PROVIDED'}],openInspectionRequirements:['Synthetic inspection']};
const s={...seed.scenarios[0],id:'scoped-s',projectId:seed.id,componentId:c.id};
const building:Building={...original,scenarioPlans:{[buildingLabels[0]]:{selection:{[c.id]:s.id},savedAt:'2026-12-06T00:00:00Z',basis:{...emptyBasis,residualNetEur:25,residualSource:'Synthetic quote'}}}};
const foreign={...c,id:'foreign',buildingId:'other-building',name:'FOREIGN_COMPONENT'};
const project:Project={...seed,buildings:[building],components:[c,foreign],scenarios:[s]};
function workbook(){const wb=createCostWorkbook([s],project.name,c.name,true);appendBuildingSheets(wb,project,building);return XLSX.read(XLSX.write(wb,{type:'array',bookType:'xlsx'}),{type:'array'});}
describe('QA-08 building report',()=>{
 it('roundtrips all thirteen worksheets',()=>expect(workbook().SheetNames).toEqual(['Varianten','Kostenpositionen','Wirtschaftlichkeit','Gebaeudekontext','Gebaeudevarianten','Bauteilzuordnung','Materialkataster','Materialnachweise','Schadstoffscreening','Pruefplan','Umweltrisiken','MCDA Bauteile','Entscheidungshistorie']));
 it('does not export other building components',()=>{const wb=workbook();expect(wb.SheetNames.some(n=>JSON.stringify(XLSX.utils.sheet_to_json(wb.Sheets[n],{header:1})).includes('FOREIGN_COMPONENT'))).toBe(false);});
 it('rejects foreign building identity',()=>expect(()=>buildingReport(project,{...building,projectId:'foreign'})).toThrow());
 it('exports all concepts as drafts with rank blocked',()=>{const ws=workbook().Sheets.Gebaeudevarianten;for(let i=2;i<=5;i++)expect(ws['L'+i].v).toContain('GESPERRT');expect(ws.E2.v).toBe(25);expect(ws.F2.v).toBe('Synthetic quote');expect(ws.E3.v).toBe('UNKNOWN');});
 it('preserves material evidence as literal strings',()=>{const ws=workbook().Sheets.Materialnachweise;expect(ws.C2.v).toBe('=1+1');expect(ws.C2.f).toBeUndefined();expect(ws.D2.v).toBe('UNKNOWN');expect(ws.F2.v).toBe('Synthetic lab');});
 it('never promotes pollutant screening into a finding',()=>{const r=buildingReport(project,building);expect(r.pollutants).toHaveLength(7);expect(r.pollutants.every(p=>p.finding==='UNKNOWN')).toBe(true);});
 it('includes scoped open inspections and assignments',()=>{const r=buildingReport(project,building);expect(r.checks.some(x=>x.text==='Synthetic inspection')).toBe(true);expect(r.variants[0].assignments).toEqual([{component:c.name,scenario:s.name}]);});
});
