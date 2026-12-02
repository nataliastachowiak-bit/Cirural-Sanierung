import {spawn} from 'node:child_process';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {createServer} from 'node:net';
import {performance} from 'node:perf_hooks';
const dir=await mkdtemp(join(tmpdir(),'resourceloop-smoke-'));
const probe=createServer();await new Promise(r=>probe.listen(0,'127.0.0.1',r));const port=probe.address().port;await new Promise(r=>probe.close(r));
const base='http://127.0.0.1:'+port,t0=performance.now();
const child=spawn(process.execPath,['--import','tsx','server.ts'],{env:{...process.env,NODE_ENV:'production',PORT:String(port),RESOURCELOOP_DATA_DIR:dir,RESOURCELOOP_EXTERNAL_AI:'false',GEMINI_API_KEY:'',NOMINATIM_SEARCH_URL:'',GENESIS_API_TOKEN:''},stdio:['ignore','pipe','pipe']});
let log='';child.stdout.on('data',d=>log+=d);child.stderr.on('data',d=>log+=d);
async function request(path,options){return fetch(base+path,{...options,signal:AbortSignal.timeout(5000)});}
const empty={projects:[],materials:[],dataSources:[],auditEvents:[],reports:[],currentUser:{name:'Smoke'},activeProjectId:'',activeBuildingId:'',activeComponentId:'',persistenceMode:'LOCAL_SERVER_AND_BROWSER'};
try{
 let health;for(let i=0;i<60;i++){try{health=await request('/api/health');if(health.ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
 assert.equal(health?.status,200,log);const elapsed=performance.now()-t0;assert.equal((await health.json()).releaseMode,'LOCAL_SINGLE_USER');
 const root=await request('/');assert.equal(root.status,200);assert.match(await root.text(),/<div id="root"/);
 assert.equal((await request('/api/unknown')).status,404);
 assert.equal((await request('/api/health',{headers:{Origin:'https://other.invalid'}})).status,403);
 assert.equal((await request('/api/ai/scan',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'})).status,403);
 assert.equal((await request('/api/geo/geocode',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({street:'Test',city:'Test'})})).status,503);
 assert.equal((await request('/api/cost/genesis/61261-0002')).status,503);
 assert.equal((await request('/api/workspace')).status,404);
 const put=(state,revision)=>request('/api/workspace',{method:'PUT',headers:{'Content-Type':'application/json',...(revision?{'X-Workspace-Revision':revision}:{})},body:JSON.stringify(state)});
 assert.equal((await put({},'EMPTY')).status,400);
 assert.equal((await put(empty)).status,428);
 const saved=await put(empty,'EMPTY');assert.equal(saved.status,200);const rev=(await saved.json()).revision;assert.ok(rev);
 assert.equal((await put({...empty,activeProjectId:'stale'},'EMPTY')).status,409);
 const loaded=await(await request('/api/workspace')).json();assert.deepEqual(loaded.state,empty);assert.equal(loaded.revision,rev);
 assert.equal((await put(empty,rev)).status,200);
 console.log('QA09 HTTP smoke PASS: startup, SPA, API 404, origin rejection, disabled AI/GIS/GENESIS, invalid body, revision-required, conflict and roundtrip. Startup ms: '+Math.round(elapsed));
}finally{child.kill();await new Promise(r=>{if(child.exitCode!==null||child.signalCode!==null)return r();child.once('exit',r);setTimeout(r,1500).unref();});await rm(dir,{recursive:true,force:true});}
