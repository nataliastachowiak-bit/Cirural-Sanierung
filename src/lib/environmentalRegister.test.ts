import { describe,it,expect } from 'vitest';
import { buildRiskRegister,sameRiskLocation } from './environmentalRegister';
import type { GeoLocation } from '../types/resourceloop';
const loc:GeoLocation={street:'Test',houseNumber:'1',postalCode:'00000',city:'Test',country:'Deutschland',latitude:51,longitude:8,geocodingStatus:'VERIFIED'};
describe('QA-03 environmental register',()=>{
 it('creates six unknown categories without invented findings',()=>{
 const r=buildRiskRegister('b',[],[],false);const all=[...r.climateRisks,...r.environmentalRisks];expect(all).toHaveLength(6);expect(new Set(all.map(x=>x.category)).size).toBe(6);expect(all.every(x=>x.hazardClass==='UNKNOWN'&&x.availabilityStatus==='MANUAL_IMPORT_REQUIRED')).toBe(true);
 });
 it('recognises unchanged confirmed location',()=>expect(sameRiskLocation(loc,{...loc})).toBe(true));
 it('rejects changed address and coordinates',()=>{expect(sameRiskLocation(loc,{...loc,street:'Other'})).toBe(false);expect(sameRiskLocation(loc,{...loc,latitude:52})).toBe(false);});
 it('rejects missing coordinates',()=>expect(sameRiskLocation(loc,{...loc,latitude:null})).toBe(false));
 it('discards prior findings on reset',()=>{const r=buildRiskRegister('b',[],[],false);const old={...r.climateRisks[0],hazardClass:'HIGH',availabilityStatus:'AVAILABLE' as const};expect(buildRiskRegister('b',[old],[],false).climateRisks[0].hazardClass).toBe('UNKNOWN');});
 it('retains available findings only when requested',()=>{const r=buildRiskRegister('b',[],[],false);const old={...r.climateRisks[0],hazardClass:'HIGH',availabilityStatus:'AVAILABLE' as const};expect(buildRiskRegister('b',[old],[],true).climateRisks[0].hazardClass).toBe('HIGH');});
 it('normalizes unavailable findings to UNKNOWN',()=>{const r=buildRiskRegister('b',[],[],false);const old={...r.climateRisks[0],hazardClass:'LOW',availabilityStatus:'UNAVAILABLE' as const};expect(buildRiskRegister('b',[old],[],true).climateRisks[0].hazardClass).toBe('UNKNOWN');});
});
