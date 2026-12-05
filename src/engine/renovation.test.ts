import { describe,it,expect } from 'vitest';
import { makeRows, estimateRows, toCostItem, buildingRows, parseNonnegative } from './renovation';
describe('Renovation & Cost Intelligence',()=>{
 it('generates case-specific positions without invented prices',()=>{const r=makeRows('structural');expect(r[0].label).toContain('Tragwerk');expect(estimateRows(r).totalNetEur).toBeNull();});
 it('requires source, date and region before a price is counted',()=>{const r={...makeRows('facade')[0],price:'600'};expect(toCostItem(r).unitPriceNetEur).toBeNull();expect(toCostItem({...r,source:'Angebot A',date:'2026-12-02',region:'OWL'}).unitPriceNetEur).toBe(600);});
 it('calculates a documented scenario and uncertainty',()=>{const rows=buildingRows().map(r=>({...r,price:'100',source:'Test fixture',date:'2026-12-02',region:'DEMO',uncertainty:'10'}));const s=estimateRows(rows);expect(s.totalNetEur).toBe(400);expect(s.totalGrossEur).toBe(476);expect(s.sensitivityRangeEur.lowNetEur).toBe(360);});
 it('never counts empty, negative or nonfinite amounts as zero',()=>{expect(parseNonnegative('')).toBeNull();expect(parseNonnegative('-1')).toBeNull();expect(parseNonnegative('Infinity')).toBeNull();});
});
