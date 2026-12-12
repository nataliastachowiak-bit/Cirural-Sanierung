import {z} from 'zod';
import type {Pool} from 'pg';
const modules=['dashboard','projects','building_intelligence','smart_scanner','product_twin','material_intelligence','decision_compass','scenario_comparison','decision_memory','data_trust','reports','settings'] as const;
const entry=z.object({id:z.enum(['M01','M02','M03']),elapsedMs:z.number().int().min(0).max(86400000),outcome:z.enum(['answered','skipped','aborted']),answers:z.array(z.union([z.number().min(0).max(1e9),z.enum(['yes','no'])])).max(2),correct:z.boolean().nullable(),helpUses:z.number().int().min(0).max(10000).optional(),modules:z.array(z.enum(modules)).max(12)}).strict();
const measurement=z.object({version:z.literal('RL-CGM-01'),runId:z.string().uuid(),caseId:z.enum(['X','Y']),entries:z.array(entry).min(1).max(3),rating:z.number().int().min(1).max(5).nullable(),usability:z.number().int().min(1).max(5).nullable().optional(),status:z.enum(['completed','aborted']),totalTaskMs:z.number().int().min(0).max(259200000)}).strict();
const row=z.object({runId:z.string().uuid(),receivedAt:z.iso.datetime({offset:true}),source:z.enum(['participant','protected']),classification:z.enum(['unclassified','selftest','participant']),measurement}).strict();
const schema=z.object({format:z.literal('RL-VALIDATION-BACKUP-01'),exportedAt:z.iso.datetime({offset:true}),recordCount:z.number().int().min(0).max(1000),rows:z.array(row).max(1000)}).strict();
export function parseValidationBackup(input:unknown){
 const backup=schema.parse(input);
 if(backup.recordCount!==backup.rows.length||new Set(backup.rows.map(r=>r.runId)).size!==backup.rows.length)throw Error('Invalid backup count or duplicate ID');
 for(const r of backup.rows){
  const d=r.measurement;
  if(r.runId!==d.runId||d.totalTaskMs!==d.entries.reduce((s,e)=>s+e.elapsedMs,0)||d.entries.some((e,i)=>e.id!=='M0'+(i+1)||(e.outcome==='aborted'&&i!==d.entries.length-1))||(d.status==='completed'&&(d.entries.length!==3||d.entries.some(e=>e.outcome==='aborted')))||(d.status==='aborted'&&d.entries.at(-1)?.outcome!=='aborted'))throw Error('Invalid measurement sequence');
  for(const [i,e] of d.entries.entries()){
   if(r.source==='participant'&&e.modules.some(m=>!['dashboard','product_twin','scenario_comparison','decision_compass'].includes(m)))throw Error('Invalid participant module');
   if(e.outcome!=='answered'){if(e.answers.length||e.correct!==null)throw Error('Invalid skipped measurement');continue;}
   const a=e.answers;
   if(i===0?(a.length!==1||typeof a[0]!=='number'):i===1?(a.length!==2||a.some(v=>typeof v!=='number')):(a.length!==1||!['yes','no'].includes(String(a[0]))))throw Error('Invalid answer');
   const correct=i===0?a[0]===24:i===1?a[0]===(d.caseId==='X'?47000:48000)&&a[1]===(d.caseId==='X'?56500:57500):a[0]==='no';
   if(e.correct!==correct)throw Error('Inconsistent score');
  }
 }
 return backup;
}
// Administrative restore only. No HTTP endpoint. All-or-nothing; never overwrite existing rows.
export async function restoreValidationBackup(db:Pool,input:unknown){
 const backup=parseValidationBackup(input), client=await db.connect();
 let inserted=0,existing=0;
 try{
  await client.query('BEGIN');
  for(const r of backup.rows){
   const args=[r.runId,r.receivedAt,r.source,r.classification,JSON.stringify(r.measurement)];
   const result=await client.query('INSERT INTO resourceloop_validation.mission_results(run_id,received_at,source,classification,measurement) VALUES($1,$2,$3,$4,$5::jsonb) ON CONFLICT(run_id) DO NOTHING RETURNING run_id',args);
   if(result.rowCount===1){inserted++;continue;}
   const same=await client.query('SELECT (received_at=$2::timestamptz AND source=$3 AND classification=$4 AND measurement=$5::jsonb) AS same FROM resourceloop_validation.mission_results WHERE run_id=$1',args);
   if(same.rows[0]?.same!==true)throw Error('Backup conflicts with existing record');
   existing++;
  }
  await client.query('COMMIT');return {inserted,existing};
 }catch(e){await client.query('ROLLBACK');throw e;}finally{client.release();}
}
