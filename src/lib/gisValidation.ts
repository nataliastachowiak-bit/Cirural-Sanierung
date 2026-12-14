import {z} from 'zod';

export const gisMeasurementSchema=z.object({
 version:z.literal('RL-GIS-01'),
 runId:z.string().uuid(),
 caseId:z.enum(['X','Y']),
 outcome:z.enum(['yes','no','unavailable']),
 addressFound:z.boolean(),
 mapLoaded:z.boolean(),
 consentVersion:z.literal('RL-GIS-01-consent-2026-12-14')
}).strict().refine(d=>!d.mapLoaded||d.addressFound,{message:'Map requires an address match'}).refine(d=>d.outcome!=='yes'||d.mapLoaded,{message:'Confirmed location requires a loaded map'});
export type GisMeasurement=z.infer<typeof gisMeasurementSchema>;
export type GisClassification='unclassified'|'selftest'|'participant';
export type GisReviewRow={runId:string;receivedAt:string;classification:GisClassification;measurement:GisMeasurement};

export function gisKpis(rows:GisReviewRow[]){
 const confirmed=rows.filter(r=>r.classification==='participant');
 const metrics=(sample:GisReviewRow[])=>{
  const n=sample.length;
  const count=(f:(m:GisMeasurement)=>boolean)=>sample.filter(r=>f(r.measurement)).length;
  return {n,addressFound:count(m=>m.addressFound),mapLoaded:count(m=>m.mapLoaded),correctLocation:count(m=>m.outcome==='yes'),unavailable:count(m=>m.outcome==='unavailable')};
 };
 return {total:rows.length,selftests:rows.filter(r=>r.classification==='selftest').length,unclassified:rows.filter(r=>r.classification==='unclassified').length,all:metrics(confirmed),X:metrics(confirmed.filter(r=>r.measurement.caseId==='X')),Y:metrics(confirmed.filter(r=>r.measurement.caseId==='Y'))};
}
