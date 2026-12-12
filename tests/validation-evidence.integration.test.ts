import {afterAll,describe,expect,it} from 'vitest';
import {Pool} from 'pg';
import ExcelJS from 'exceljs';
import {randomUUID} from 'node:crypto';
import {buildValidationWorkbook,validationBackup} from '../src/lib/validationExport';
import {parseValidationBackup,restoreValidationBackup} from '../src/lib/validationRestore';
import {validationKpis,type ReviewRow} from '../src/lib/validationKpis';
import {listValidationResults,classifyValidationResult,closeValidationReview} from '../src/lib/validationReview';
const at='2026-12-11T12:00:00.000Z';
function row(classification:ReviewRow['classification'],caseId='X'):ReviewRow{
 const runId=randomUUID();return {runId,receivedAt:at,source:'participant',classification,measurement:{runId,version:'RL-CGM-01',caseId,entries:[{id:'M01',elapsedMs:1000,outcome:'answered',answers:[24],correct:true,modules:['product_twin']},{id:'M02',elapsedMs:2000,outcome:'answered',answers:caseId==='X'?[47000,56500]:[48000,57500],correct:true,modules:['scenario_comparison']},{id:'M03',elapsedMs:3000,outcome:'answered',answers:['no'],correct:true,modules:['decision_compass']}],rating:4,usability:5,status:'completed',totalTaskMs:6000}};
}
it('KPI excludes selftests and unclassified, preserves missing values',()=>{
 const rows=[row('participant'),row('selftest'),row('unclassified')];
 expect(validationKpis(rows)).toMatchObject({participants:1,selftests:1,unclassified:1,averageSeconds:6,success:100,errorRate:0,usefulness:4,usability:5});
 expect(validationKpis(rows.slice(1))).toMatchObject({participants:0,success:null,errorRate:null,averageSeconds:null,usefulness:null});
});
it('XLSX reopens with exact rows, correct cells and raw values; JSON validates',async()=>{
 const rows=[row('participant'),row('selftest','Y')];
 rows[0].measurement.entries[0].helpUses=0;rows[0].measurement.entries[1].helpUses=2;rows[1].measurement.entries[0].helpUses=9;
 expect(validationKpis(rows)).toMatchObject({helpMeasured:2,helpTotal:2,helpRate:50});
 expect(validationKpis([row('participant')])).toMatchObject({helpMeasured:0,helpTotal:null,helpRate:null});
 const buf=await buildValidationWorkbook(rows,at),wb=new ExcelJS.Workbook();
 await wb.xlsx.load(buf as unknown as Parameters<typeof wb.xlsx.load>[0]);
 expect(wb.worksheets.map(s=>s.name)).toEqual(['Auswertung','Messprotokolle','Aufgaben']);
 expect(wb.getWorksheet('Messprotokolle')?.rowCount).toBe(3);
 expect(wb.getWorksheet('Aufgaben')?.rowCount).toBe(7);
 expect(wb.getWorksheet('Auswertung')?.getCell('B3').value).toBe(1);
 expect(wb.getWorksheet('Messprotokolle')?.getCell('H2').value).toBe(6);
 expect(wb.getWorksheet('Aufgaben')?.getCell('F3').value).toBe(47000);
 expect(wb.getWorksheet('Aufgaben')?.getCell('J2').value).toBe(0);
 expect(wb.getWorksheet('Aufgaben')?.getCell('J3').value).toBe(2);
 expect(wb.getWorksheet('Aufgaben')?.getCell('J4').value).toBeNull();
 const b=validationBackup(rows,at);
 expect(parseValidationBackup(JSON.parse(JSON.stringify(b))).rows).toEqual(rows);
 expect(()=>parseValidationBackup({...b,recordCount:5})).toThrow();
 expect(()=>parseValidationBackup({...b,rows:[rows[0],rows[0]]})).toThrow();
 const bad=structuredClone(b);bad.rows[0].measurement.entries[0].correct=false;
 expect(()=>parseValidationBackup(bad)).toThrow();
 const invalidHelp=structuredClone(b);invalidHelp.rows[0].measurement.entries[0].helpUses=-1;
 expect(()=>parseValidationBackup(invalidHelp)).toThrow();
});
const adminUrl=process.env.RESOURCELOOP_VALIDATION_RESTORE_CI_URL;
describe.skipIf(!adminUrl)('disposable PostgreSQL restore and reviewer role',()=>{
 const db=new Pool({connectionString:adminUrl});
 const review=new Pool({connectionString:process.env.RESOURCELOOP_VALIDATION_REVIEW_DATABASE_URL});
 afterAll(async()=>{await closeValidationReview();await review.end();await db.end();});
 it('restores, checks identical retry, rejects conflicts atomically, enforces reviewer permissions',async()=>{
 const first=row('participant'), second=row('selftest','Y');
 first.measurement.entries[1].helpUses=2;
 const b=validationBackup([first,second],at);
 expect(await restoreValidationBackup(db,b)).toEqual({inserted:2,existing:0});
 expect(await restoreValidationBackup(db,b)).toEqual({inserted:0,existing:2});
 const snapshot=await listValidationResults();expect(snapshot.rows.find(r=>r.runId===first.runId)?.classification).toBe('participant');
 expect(snapshot.rows.find(r=>r.runId===first.runId)?.measurement.entries[1].helpUses).toBe(2);
 expect(await classifyValidationResult(first.runId,'selftest')).toBe(true);
 expect((await listValidationResults()).rows.find(r=>r.runId===first.runId)?.classification).toBe('selftest');
 const fresh=row('unclassified');
 await expect(restoreValidationBackup(db,validationBackup([fresh,first],at))).rejects.toThrow();
 expect((await db.query('SELECT run_id FROM resourceloop_validation.mission_results WHERE run_id=$1',[fresh.runId])).rowCount).toBe(0);
 await expect(review.query('DELETE FROM resourceloop_validation.mission_results WHERE run_id=$1',[first.runId])).rejects.toThrow();
 await expect(review.query("UPDATE resourceloop_validation.mission_results SET source='protected' WHERE run_id=$1",[first.runId])).rejects.toThrow();
 await expect(review.query('SELECT * FROM public.dg02_isolation_sentinel')).rejects.toThrow();
 });
});
