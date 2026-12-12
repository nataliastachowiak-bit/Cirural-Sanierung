import {readFileSync,statSync} from 'node:fs';
import {Pool} from 'pg';
import {parseValidationBackup,restoreValidationBackup} from '../src/lib/validationRestore';
async function main(){
 const [file,flag]=process.argv.slice(2);
 if(!file||!['--check','--restore-approved-target'].includes(flag??'')||process.argv.length!==4)throw Error('Usage: tsx scripts/restore-validation.ts BACKUP.json --check|--restore-approved-target');
 if(statSync(file).size>16*1024*1024)throw Error('Backup size limit exceeded');
 const backup=parseValidationBackup(JSON.parse(readFileSync(file,'utf8')));
 if(flag==='--check'){console.log('Valid backup; rows: '+backup.recordCount);return;}
 const connectionString=process.env.RESOURCELOOP_VALIDATION_RESTORE_DATABASE_URL;
 if(!connectionString)throw Error('Explicit restore database URL required');
 const db=new Pool({connectionString,max:1,connectionTimeoutMillis:5000,statement_timeout:15000});
 try{console.log(await restoreValidationBackup(db,backup));}finally{await db.end();}
}
main().catch(()=>{console.error('Validation restore/check failed; no success confirmed.');process.exitCode=1;});
