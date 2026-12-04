import {spawn,execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {createServer as createHttpServer} from 'node:http';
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
 // Deterministic local GIS contracts: no request to external services.
 const jsonPost=(path,body)=>request(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
 for(const key of ['ground','contamination']){
   const response=await request('/api/geo/risk-capabilities/'+key);
   assert.equal(response.status,400);assert.equal((await response.json()).status,'MANUAL_IMPORT_REQUIRED');
 }
 const invalidSource=await request('/api/geo/risk-capabilities/not-a-risk-source');
 assert.equal(invalidSource.status,404);assert.equal((await invalidSource.json()).status,'UNAVAILABLE');
 for(const coordinates of [{lat:91,lon:8},{lat:52,lon:181},{lat:null,lon:8}]){
   const response=await jsonPost('/api/geo/building-context',coordinates);
   assert.equal(response.status,400);
 }
 const disabledGeo=await jsonPost('/api/geo/geocode',{street:'Test',houseNumber:'12',postalCode:'33602',city:'Test',country:'Deutschland'});
 assert.equal(disabledGeo.status,503);const geoData=await disabledGeo.json();assert.equal(geoData.status,'UNAVAILABLE');assert.deepEqual(geoData.matches,[]);
 console.log('BI local HTTP contracts PASS: manual sources, invalid source, invalid coordinates, disabled geocoder. No external requests.');
 // Test the read-only BI probe against an isolated loopback fixture, not a live GIS provider.
 const fixture=createHttpServer((req,res)=>{
   const p=req.url;let code=404;let data={status:'UNAVAILABLE'};
   if(p==='/api/health'){code=200;data={ok:true,publicRelease:false};}
   else if(p==='/api/geo/risk-capabilities/flood'){code=200;data={status:'AVAILABLE',xml:'<WMS_Capabilities><Layer/></WMS_Capabilities>',retrievedAt:'2026-01-01T00:00:00Z'};}
   else if(['/api/geo/risk-capabilities/rain','/api/geo/risk-capabilities/geology','/api/geo/risk-capabilities/weather'].includes(p)){code=502;data={status:'UNAVAILABLE'};}
   else if(['/api/geo/risk-capabilities/ground','/api/geo/risk-capabilities/contamination'].includes(p)){code=400;data={status:'MANUAL_IMPORT_REQUIRED'};}
   else if(p==='/api/geo/building-context'){code=400;data={error:'Invalid coordinates'};}
   res.writeHead(code,{'Content-Type':'application/json'});res.end(JSON.stringify(data));
 });
 await new Promise((resolve,reject)=>{fixture.once('error',reject);fixture.listen(0,'127.0.0.1',resolve);});
 try{
   const run=promisify(execFile);
   await run(process.execPath,['--check','scripts/validate-building-intelligence.mjs']);
   let output;let exitCode=0;
   try{output=(await run(process.execPath,['scripts/validate-building-intelligence.mjs'],{env:{...process.env,RL_BASE_URL:'http://127.0.0.1:'+fixture.address().port},timeout:30000})).stdout;}
   catch(e){exitCode=e.code;output=e.stdout;}
   assert.equal(exitCode,2,'Incomplete fixture evidence must not be reported as a successful live run');
   const evidence=JSON.parse(output);
   const statuses=Object.fromEntries(evidence.rows.map(r=>[r.id,r.status]));
   assert.equal(statuses['BI-HEALTH'],'PASS');assert.equal(statuses['WMS-flood'],'PASS');
   for(const key of ['rain','geology','weather']){assert.equal(statuses['WMS-'+key],'BLOCKED');assert.equal(statuses['WMS-'+key+'-fallback'],'PASS');}
   for(const id of ['MANUAL-ground','MANUAL-contamination','WMS-invalid-key','GIS-invalid-coordinates'])assert.equal(statuses[id],'PASS');
   for(const id of ['BI-01','BI-02','BI-03']){assert.equal(statuses[id+'-geocode'],'NOT_RUN');assert.equal(statuses[id+'-overpass'],'NOT_RUN');}
   assert.equal(statuses['WMS-GetMap-and-ALKIS'],'NOT_RUN');
   assert.equal(statuses['measure-cost-export-E2E'],'NOT_RUN');
   assert.equal(evidence.geoOptIn,false);
   console.log('BI probe fixture PASS: syntax, structured evidence, PASS/BLOCKED/NOT_RUN and exit 2; no live GIS validation.');
 }finally{await new Promise(r=>fixture.close(r));}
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
