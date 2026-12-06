import {describe,it,expect} from 'vitest';
import * as XLSX from 'xlsx';
import {createCostWorkbook} from './costWorkbook';
import {createDemoSeed} from '../data/demoSeed';
import {calculateScenarioCosts} from '../engine/calculations';
import type {Scenario,CostItem} from '../types/resourceloop';
const item:CostItem={id:'synthetic',category:'MATERIAL',label:'=1+1',quantity:2,unit:'Stk',unitPriceNetEur:7875,status:'CALCULATED',uncertaintyPct:10,sourceNote:'Synthetic source',priceEvidence:{kind:'INDEX_ADJUSTED',region:'NRW',sourceRef:'Synthetic quote',priceDate:'2026-12-01',unit:'Stk',basePrice:7000,baseIndex:120,targetIndex:135,indexSeriesRef:'Synthetic series'}};
const scenario:Scenario={...createDemoSeed().projects[0].scenarios[0],costItems:[item],vatRatePct:19,investmentInputs:{reservePct:10,baselineEnergyKwh:35000,scenarioEnergyKwh:20000,energyPriceEurKwh:0.25,baselineScenarioCostEur:10000,sourceRef:'Synthetic assumptions'}};
function roundtrip(s:Scenario){const wb=createCostWorkbook([s],'Synthetic project','Synthetic component',true);return XLSX.read(XLSX.write(wb,{type:'array',bookType:'xlsx'}),{type:'array'});}
describe('QA-06 cost workbook',()=>{
 it('roundtrips three named worksheets',()=>expect(roundtrip(scenario).SheetNames).toEqual(['Varianten','Kostenpositionen','Wirtschaftlichkeit']));
 it('exports engine totals as numeric cells',()=>{const wb=roundtrip(scenario),c=calculateScenarioCosts(scenario);expect(wb.Sheets.Varianten.E2.v).toBe(c.totalNetEur);expect(wb.Sheets.Varianten.F2.v).toBe(c.totalGrossEur);expect(wb.Sheets.Varianten.C2.v).toBe('DEMO');});
 it('preserves unknown prices as text',()=>{const wb=roundtrip({...scenario,costItems:[{...item,unitPriceNetEur:null,status:'UNKNOWN'}]});expect(wb.Sheets.Varianten.E2.v).toBe('UNKNOWN');expect(wb.Sheets.Kostenpositionen.F2.v).toBe('UNKNOWN');});
 it('preserves price provenance and treats formula-like labels as strings',()=>{const ws=roundtrip(scenario).Sheets.Kostenpositionen;expect(ws.B2.t).toBe('s');expect(ws.B2.f).toBeUndefined();expect(ws.B2.v).toBe('=1+1');expect(ws.L2.v).toBe('NRW');expect(ws.Q2.v).toBe('Synthetic series');expect(ws.R2.v).toBe('Synthetic quote');});
 it('exports consistent investment calculations',()=>{const ws=roundtrip(scenario).Sheets.Wirtschaftlichkeit;expect(ws.C2.v).toBe(1575);expect(ws.D2.v).toBe(17325);expect(ws.J2.v).toBe(3750);expect(ws.L2.v).toBe(1.95);});
});
