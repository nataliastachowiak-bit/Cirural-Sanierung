import {Pool} from 'pg';

type Kind='writer'|'review';
const table='resourceloop_validation.mission_results';
const expected={writer:'resourceloop_validation_writer',review:'resourceloop_validation_review'} as const;
const envKeys={writer:'RESOURCELOOP_VALIDATION_DATABASE_URL',review:'RESOURCELOOP_VALIDATION_REVIEW_DATABASE_URL'} as const;

// Read-only probe of the same connection strings used by the application.
// Never log a URI, credential, row, unexpected role name or raw driver error.
export async function validationRoleReadiness(kind:Kind):Promise<'PASS'|'NOT_CONFIGURED'|'ROLE_MISMATCH'|'PRIVILEGE_MISMATCH'|'UNAVAILABLE'>{
 const connectionString=process.env[envKeys[kind]]?.trim();
 if(!connectionString)return 'NOT_CONFIGURED';
 let pool:Pool|undefined;
 try{
  pool=new Pool({connectionString,max:1,connectionTimeoutMillis:5000,statement_timeout:5000,query_timeout:7000});
  pool.on('error',()=>{});
  const result=await pool.query(
   `SELECT current_user AS role, NOT (r.rolsuper OR r.rolcreatedb OR r.rolcreaterole OR r.rolbypassrls) AS restricted,
   has_table_privilege(current_user,$1,'SELECT') AS read_ok,
   has_table_privilege(current_user,$1,'INSERT') AS insert_ok,
   has_table_privilege(current_user,$1,'DELETE') AS delete_ok,
   has_column_privilege(current_user,$1,'classification','UPDATE') AS classify_ok,
   has_column_privilege(current_user,$1,'measurement','UPDATE') AS modify_ok,
   has_column_privilege(current_user,$1,'source','UPDATE') AS source_modify,
   has_column_privilege(current_user,$1,'run_id','UPDATE') AS id_modify,
   has_column_privilege(current_user,$1,'received_at','UPDATE') AS time_modify
   FROM pg_roles r WHERE r.rolname=current_user`,[table]);
  const row=result.rows[0];
  if(row?.role!==expected[kind])return 'ROLE_MISMATCH';
  if(!row.restricted||!row.read_ok||row.delete_ok||row.modify_ok||row.source_modify||row.id_modify||row.time_modify||row.insert_ok!==(kind==='writer')||row.classify_ok!==(kind==='review'))return 'PRIVILEGE_MISMATCH';
  await pool.query('SELECT run_id FROM resourceloop_validation.mission_results LIMIT 1');
  return 'PASS';
 }catch{return 'UNAVAILABLE';}
 finally{if(pool)await pool.end().catch(()=>{});}
}

export async function logValidationRoleReadiness():Promise<void>{
 const [writer,review]=await Promise.all([validationRoleReadiness('writer'),validationRoleReadiness('review')]);
 console.info('[VAL-05] live-role-readiness writer='+writer+' review='+review);
}
