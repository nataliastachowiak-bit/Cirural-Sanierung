import {request} from 'node:http';
import {spawn} from 'node:child_process';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {setTimeout as sleep} from 'node:timers/promises';
import {createDemoSeed} from '../src/data/demoSeed';
const dir=mkdtempSync(join(tmpdir(),'resourceloop-qa09-'));
const port=39739,base='http://127.0.0.1:'+port;
const server=spawn(process.execPath,['--import','tsx','server.ts'],{env:{...process.env,PORT:String(port),NODE_ENV:'production',GEMINI_API_KEY:'',GENESIS_TOKEN:'',RESOURCELOOP_DATA_DIR:dir},stdio:'inherit'});
const get=()=>fetch(base+'/api/workspace',{signal:AbortSignal.timeout(6000)});
const put=(state:unknown,revision?:string)=>fetch(base+'/api/workspace',{method:'PUT',headers:{'Content-Type':'application/json',...(revision?{'X-Workspace-Revision':revision}:{})},body:JSON.stringify(state),signal:AbortSignal.timeout(6000)});
try{
 let ready=false;
 for(let i=0;i<60;i++){if(server.exitCode!==null)throw Error('Server exited');try{ready=(await fetch(base+'/api/health',{signal:AbortSignal.timeout(1000)})).ok;if(ready)break;}catch{}await sleep(500);}
 assert.ok(ready);
 // Use raw HTTP: fetch may normalize forbidden browser headers, notably Host.
 for(const headers of ([{'Host':'example.invalid'},{'Origin':'https://example.invalid'},{'Origin':'null'},{'Sec-Fetch-Site':'cross-site'}] as Record<string,string>[])){
  const status=await new Promise<number>((resolve,reject)=>{
   const req=request(base+'/api/workspace',{headers,timeout:6000},res=>{res.resume();res.on('end',()=>resolve(res.statusCode??0));});
   req.on('error',reject);req.on('timeout',()=>req.destroy(Error('HTTP timeout')));req.end();
  });
  assert.equal(status,403,'Untrusted request must be denied: '+Object.keys(headers).join(','));
 }
 const sameOrigin=await fetch(base+'/api/health',{headers:{Origin:base},signal:AbortSignal.timeout(6000)});
 assert.equal(sameOrigin.status,200);
 console.log('PASS API host/origin restrictions (5 cases)');
 const initial=await get();assert.equal(initial.status,404);assert.equal((await initial.json()).revision,'EMPTY');
 console.log('PASS empty isolated store');
 const seed=JSON.parse(JSON.stringify(createDemoSeed())) as ReturnType<typeof createDemoSeed>;assert.ok(seed.projects.every(p=>p.isDemo));
 assert.equal((await put(seed)).status,428);
 console.log('PASS missing revision');
 assert.equal((await put({projects:[]},'EMPTY')).status,400);
 console.log('PASS malformed workspace');
 const saved=await put(seed,'EMPTY');assert.equal(saved.status,200);const first=(await saved.json()).revision;assert.match(first,/^[a-f0-9]{64}$/);
 console.log('PASS initial save');
 const loaded=await get();assert.equal(loaded.headers.get('cache-control'),'no-store');const initialState=await loaded.json();assert.equal(initialState.revision,first);assert.ok(JSON.stringify(initialState.state)===JSON.stringify(seed),'Persisted JSON differs from sent JSON');
 console.log('PASS reload and privacy header');
 const a=structuredClone(seed),b=structuredClone(seed);a.projects[0].name='Synthetic A';b.projects[0].name='Synthetic B';
 const results=await Promise.all([put(a,first),put(b,first)]);
 assert.deepEqual(results.map(x=>x.status).sort(),[200,409]);
 const winner=results[0].status===200?a:b;
 const latest=await (await get()).json();assert.deepEqual(latest.state,winner);assert.notEqual(latest.revision,first);
 assert.deepEqual(JSON.parse(readFileSync(join(dir,'workspace.json'),'utf8')),winner);
 console.log('PASS concurrent writers: one accepted, one rejected; persisted winner preserved');
 assert.equal((await put(seed,first)).status,409);
 assert.deepEqual((await (await get()).json()).state,winner);
 console.log('PASS stale retry cannot overwrite');
 const next=await put(seed,latest.revision);assert.equal(next.status,200);
 assert.deepEqual((await (await get()).json()).state,seed);
 console.log('PASS refreshed revision permits save');
 const list=await fetch(base+'/api/workspace/backups');assert.equal(list.status,200);
 const backups=(await list.json()).backups;
 assert.ok(backups.length>=2);
 const target=backups.find((b:{sha256:string;integrity:string})=>b.sha256===latest.revision&&b.integrity==='VERIFIED');assert.ok(target);
 const restore=(revision:string|undefined,confirm:boolean,id=target.id)=>fetch(base+'/api/workspace/restore',{method:'POST',headers:{'Content-Type':'application/json',...(revision?{'X-Workspace-Revision':revision}:{})},body:JSON.stringify({id,confirm}),signal:AbortSignal.timeout(6000)});
 const current=(await (await get()).json()).revision;
 assert.equal((await restore(undefined,true)).status,428);
 assert.equal((await restore(current,false)).status,400);
 assert.equal((await restore(latest.revision,true)).status,409);
 assert.equal((await restore(current,true,'../workspace')).status,400);
 assert.deepEqual((await (await get()).json()).state,seed);
 const restored=await restore(current,true);assert.equal(restored.status,200);
 assert.equal((await restored.json()).revision,latest.revision);
 assert.deepEqual((await (await get()).json()).state,winner);
 console.log('PASS backup listing, confirmation, stale revision, invalid ID and verified HTTP restore (6 checks)');
}finally{server.kill('SIGTERM');await new Promise<void>(resolve=>{if(server.exitCode!==null||server.signalCode!==null)resolve();else server.once('exit',()=>resolve());});rmSync(dir,{recursive:true,force:true});}
