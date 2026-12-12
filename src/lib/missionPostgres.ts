import {Pool} from 'pg';

type Measurement={runId:string;[key:string]:unknown};
type Source='participant'|'protected';
let pool:Pool|undefined;

export function missionPostgresConfigured():boolean {
  return Boolean(process.env.RESOURCELOOP_VALIDATION_DATABASE_URL?.trim());
}

function getPool():Pool {
  const connectionString=process.env.RESOURCELOOP_VALIDATION_DATABASE_URL?.trim();
  if(!connectionString)throw Error('Validation database not configured');
  if(!pool){
    pool=new Pool({connectionString,max:2,connectionTimeoutMillis:5000,idleTimeoutMillis:10000,statement_timeout:5000,query_timeout:7000});
    pool.on('error',()=>{ /* no credentials or measurement content in logs */ });
  }
  return pool;
}

// Unique primary key and JSONB equality enforce idempotency even across app restarts.
export async function saveMissionToPostgres(d:Measurement,receivedAt:string,source:Source):Promise<'inserted'|'existing'|'conflict'>{
  const db=getPool();
  const inserted=await db.query('INSERT INTO resourceloop_validation.mission_results (run_id,received_at,source,measurement) VALUES ($1,$2,$3,$4::jsonb) ON CONFLICT (run_id) DO NOTHING RETURNING run_id',[d.runId,receivedAt,source,JSON.stringify(d)]);
  if(inserted.rowCount===1)return 'inserted';
  const existing=await db.query<{same:boolean}>('SELECT (source=$2 AND measurement=$3::jsonb) AS same FROM resourceloop_validation.mission_results WHERE run_id=$1',[d.runId,source,JSON.stringify(d)]);
  return existing.rows[0]?.same===true?'existing':'conflict';
}

export async function closeMissionPostgres():Promise<void>{
  if(pool){const old=pool;pool=undefined;await old.end();}
}
