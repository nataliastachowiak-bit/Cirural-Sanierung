import {afterAll,describe,expect,it} from 'vitest';
import {Pool} from 'pg';
import {randomUUID} from 'node:crypto';
import {saveMissionToPostgres,closeMissionPostgres} from '../src/lib/missionPostgres';

const url=process.env.RESOURCELOOP_VALIDATION_DATABASE_URL;
describe.skipIf(!url)('VAL-05 isolated PostgreSQL integration',()=>{
 const db=new Pool({connectionString:url});
 afterAll(async()=>{await closeMissionPostgres();await db.end();});
 it('stores once, survives reconnect, rejects conflicting IDs and concurrent duplicates',async()=>{
   const d={runId:randomUUID(),caseId:'X',status:'completed',rating:4,usability:5};
   const receivedAt=new Date().toISOString();
   expect(await saveMissionToPostgres(d,receivedAt,'protected')).toBe('inserted');
   await closeMissionPostgres();
   expect(await saveMissionToPostgres(d,new Date().toISOString(),'protected')).toBe('existing');
   expect(await saveMissionToPostgres({...d,rating:5},receivedAt,'protected')).toBe('conflict');
   expect(await saveMissionToPostgres(d,receivedAt,'participant')).toBe('conflict');
   const d2={...d,runId:randomUUID(),caseId:'Y'};
   expect((await Promise.all([saveMissionToPostgres(d2,receivedAt,'participant'),saveMissionToPostgres(d2,receivedAt,'participant')])).sort()).toEqual(['existing','inserted']);
   const r=await db.query('SELECT classification,measurement FROM resourceloop_validation.mission_results WHERE run_id=$1',[d.runId]);
   expect(r.rows).toEqual([{classification:'unclassified',measurement:d}]);
   await expect(db.query('DELETE FROM resourceloop_validation.mission_results WHERE run_id=$1',[d.runId])).rejects.toThrow();
 });
});
