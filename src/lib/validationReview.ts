import {Pool} from 'pg';
export type Classification='unclassified'|'selftest'|'participant';
let pool:Pool|undefined;
export function reviewConfigured(){return Boolean(process.env.RESOURCELOOP_VALIDATION_REVIEW_DATABASE_URL?.trim());}
function getPool(){
 const connectionString=process.env.RESOURCELOOP_VALIDATION_REVIEW_DATABASE_URL?.trim();
 if(!connectionString)throw Error('Review database not configured');
 if(!pool){pool=new Pool({connectionString,max:2,connectionTimeoutMillis:5000,idleTimeoutMillis:10000,statement_timeout:5000,query_timeout:7000});pool.on('error',()=>{});}
 return pool;
}
export async function listValidationResults(){
 const result=await getPool().query('SELECT run_id AS "runId",received_at AS "receivedAt",source,classification,measurement FROM resourceloop_validation.mission_results ORDER BY received_at DESC,run_id LIMIT 1001');
 return {rows:result.rows.slice(0,1000),truncated:result.rows.length>1000};
}
export async function classifyValidationResult(runId:string,classification:Classification){
 const result=await getPool().query('UPDATE resourceloop_validation.mission_results SET classification=$2 WHERE run_id=$1 RETURNING run_id',[runId,classification]);
 return result.rowCount===1;
}
export async function closeValidationReview(){if(pool){const old=pool;pool=undefined;await old.end();}}
