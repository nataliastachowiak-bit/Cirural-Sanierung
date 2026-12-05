import {describe,it,expect} from 'vitest';
import {finance,emptyFinance,indexedPrice,validPriceDate,lineRange,genesisCsvValid,numberInput} from './economics';
import {estimateRows,buildingRows} from './renovation';
import {makeCostWorkbook} from './costWorkbook';
const a={...emptyFinance,vat:'19',reserve:'10',reserveBasis:'Test reserve',discount:'0',horizon:'10',maintenance:'200',maintenanceBasis:'fixture',energyBefore:'10000',energyAfter:'6000',tariff:'0.25',energyBasis:'same carrier fixture',residual:'1000',residualBasis:'fixture',incrementalInvestment:'8000',incrementalBasis:'fixture comparison'};
describe('QA06 cost engine',()=>{
 it('computes indexed price with documented same-series inputs',()=>{const x={basePrice:'100',baseIndex:'100',targetIndex:'120',series:'test series',basePeriod:'2021',targetPeriod:'2026',regionFactor:'1.1',regionalSource:'fixture',source:'fixture'};expect(indexedPrice(x)).toBe(132);expect(indexedPrice({...x,baseIndex:'0'})).toBeNull();expect(indexedPrice({...x,regionalSource:''})).toBeNull();});
 it('requires actual dates and finite decimal values',()=>{expect(validPriceDate('2026-02-31')).toBe(false);expect(validPriceDate('2099-01-01')).toBe(false);expect(numberInput('0x10')).toBeNull();});
 it('computes reserve, energy, LCC and incremental payback',()=>{const r=finance(10000,a);expect(r.contingency).toBe(1000);expect(r.fundedGross).toBe(13090);expect(r.savingsKwh).toBe(4000);expect(r.savingsEur).toBe(1000);expect(r.lcc).toBe(27000);expect(r.payback).toBe(8);});
 it('does not silently fill missing or invalid finance assumptions',()=>{expect(finance(10000,emptyFinance).lcc).toBeNull();expect(finance(10000,{...a,residual:''}).lcc).toBeNull();expect(finance(10000,{...a,horizon:'101'}).lcc).toBeNull();expect(finance(10000,{...a,energyAfter:'11000'}).payback).toBeNull();});
 it('does not assume zero uncertainty',()=>{expect(lineRange(100,undefined)).toBeNull();expect(lineRange(100,101)).toBeNull();expect(lineRange(100,10)?.high).toBeCloseTo(110);});
 it('keeps incomplete costs and missing sensitivity unknown',()=>{const rows=buildingRows().map(r=>({...r,price:'100',date:'2026-01-01',region:'test',source:'fixture'}));expect(estimateRows(rows).totalNetEur).toBe(400);expect(estimateRows(rows).sensitivityRangeEur.lowNetEur).toBeNull();expect(estimateRows([...rows,rows[0]]).totalNetEur).toBeNull();});
 it('rejects API error payload as CSV',()=>{expect(genesisCsvValid('{"Status":{}}','61261-0002')).toBe(false);expect(genesisCsvValid('61261-0002;title\na;b\nc;d\ne;f','61261-0002')).toBe(true);});
 it('exports four workbook sheets and preserves unknown data',()=>{const w=makeCostWorkbook([{name:'TEST',rows:buildingRows(),inputs:emptyFinance}],{project:'p',building:'b',scope:'fixture',mode:'DEMO'});expect(w.SheetNames).toEqual(['Kontext','Positionen','Ergebnisse','Annahmen']);expect(w.Sheets.Ergebnisse.C2.v).toBe('UNKNOWN');});
});

describe('QA06 cost consistency and numeric limits',()=>{
 const rows=buildingRows().map(r=>({...r,price:'100',date:'2026-01-01',region:'fixture',source:'fixture'}));
 const meta={project:'p',building:'b',scope:'fixture',mode:'DEMO'};
 it('rejects every duplicate position in engine and export',()=>{
  const duplicate=[rows[0],rows[0]];const q=estimateRows(duplicate);
  expect(q.totalNetEur).toBeNull();expect(q.itemBreakdown.map(b=>b.lineNetEur)).toEqual([null,null]);
  const w=makeCostWorkbook([{name:'TEST',rows:duplicate,inputs:emptyFinance}],meta);
  expect(w.Sheets.Positionen.G2.v).toBe('UNKNOWN');expect(w.Sheets.Positionen.G3.v).toBe('UNKNOWN');
 });
 it('keeps absent VAT unknown in workbook while preserving net',()=>{
  const w=makeCostWorkbook([{name:'TEST',rows,inputs:{...emptyFinance,vat:''}}],meta);
  expect(w.Sheets.Ergebnisse.C2.v).toBe(400);expect(w.Sheets.Ergebnisse.D2.v).toBe('UNKNOWN');
 });
 it('blocks unsafe individual and aggregate euro amounts',()=>{
  const huge=estimateRows([{...rows[0],price:'999999999999999999999'}]);
  expect(huge.totalNetEur).toBeNull();expect(huge.itemBreakdown[0].lineNetEur).toBeNull();
  const sum=estimateRows(rows.map(r=>({...r,price:'40000000000000'})));
  expect(sum.totalNetEur).toBeNull();expect(sum.knownNetSumEur).toBeNull();expect(sum.isComplete).toBe(false);
 });
 it('matches workbook to engine for the same documented scope',()=>{
  const q=estimateRows(rows,19);const w=makeCostWorkbook([{name:'TEST',rows,inputs:emptyFinance}],meta);
  expect(w.Sheets.Ergebnisse.C2.v).toBe(q.totalNetEur);expect(w.Sheets.Ergebnisse.D2.v).toBe(q.totalGrossEur);
 });
 it('rejects overflowing financial assumptions and uncertainty',()=>{
  expect(finance(1e308,a).fundedNet).toBeNull();expect(lineRange(1e308,10)).toBeNull();
 });
});
