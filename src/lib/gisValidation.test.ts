import {describe,it,expect} from 'vitest';
import {gisMeasurementSchema,gisKpis,type GisReviewRow} from './gisValidation';
const base={version:'RL-GIS-01',runId:'550e8400-e29b-41d4-a716-446655440000',caseId:'X',outcome:'yes',addressFound:true,mapLoaded:true,consentVersion:'RL-GIS-01-consent-2026-12-14'} as const;
describe('GIS bonus validation separate from core missions',()=>{
 it.each(['X','Y'] as const)('accepts case %s',caseId=>expect(gisMeasurementSchema.safeParse({...base,caseId}).success).toBe(true));
 it('rejects address and coordinates',()=>{for(const extra of [{address:'private'},{lat:51},{lon:8}])expect(gisMeasurementSchema.safeParse({...base,...extra}).success).toBe(false);});
 it('requires consent version and valid states',()=>{
 expect(gisMeasurementSchema.safeParse({...base,consentVersion:'other'}).success).toBe(false);
 expect(gisMeasurementSchema.safeParse({...base,mapLoaded:false}).success).toBe(false);
 expect(gisMeasurementSchema.safeParse({...base,addressFound:false}).success).toBe(false);
 expect(gisMeasurementSchema.safeParse({...base,outcome:'unavailable',addressFound:false,mapLoaded:false}).success).toBe(true);
 });
 it('counts only confirmed external measurements, separately by case',()=>{
 const make=(caseId:'X'|'Y',classification:GisReviewRow['classification'],outcome:'yes'|'no'|'unavailable'='yes'):GisReviewRow=>({runId:base.runId,receivedAt:'2026-12-14',classification,measurement:{...base,caseId,outcome}});
 const k=gisKpis([make('X','participant'),make('Y','participant','no'),make('X','selftest'),make('Y','unclassified')]);
 expect(k.all).toEqual({n:2,addressFound:2,mapLoaded:2,correctLocation:1,unavailable:0});expect(k.X.n).toBe(1);expect(k.Y.correctLocation).toBe(0);expect(k.selftests).toBe(1);expect(k.unclassified).toBe(1);
 });
});