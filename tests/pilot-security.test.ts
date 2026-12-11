import {test,expect} from 'vitest';
import {spawn} from 'node:child_process';
import {createHash} from 'node:crypto';
import {createServer} from 'node:net';
import {request} from 'node:http';
import {once} from 'node:events';
import {mkdtempSync,writeFileSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
test('protected pilot HTTP security and isolated storage',async()=>{
 const listener=createServer();listener.listen(0,'127.0.0.1');await once(listener,'listening');
 const addr=listener.address();if(!addr||typeof addr==='string')throw Error('port');const port=addr.port;
 await new Promise<void>(resolve=>listener.close(()=>resolve()));
 const dir=mkdtempSync(join(tmpdir(),'pilot-test-'));const sentinel=join(dir,'workspace.json');writeFileSync(sentinel,'sentinel');
 const origin='https://pilot.example.invalid',password='synthetic-ci-only-password';
 const env={...process.env,PORT:String(port),NODE_ENV:'production',RESOURCELOOP_PILOT:'enabled',RESOURCELOOP_PILOT_ORIGIN:origin,RESOURCELOOP_PILOT_PASSWORD_SHA256:createHash('sha256').update(password).digest('hex'),RESOURCELOOP_EXTERNAL_AI:'disabled',RESOURCELOOP_DATA_DIR:dir};
 const child=spawn(process.execPath,['--import','tsx','server.ts'],{env,stdio:'ignore'});
 const auth='Basic '+Buffer.from('pilot:'+password).toString('base64');
 const call=(path:string,headers:Record<string,string>={},method='GET',payload?:unknown)=>new Promise<{status:number,headers:Record<string,unknown>,body:string}>((resolve,reject)=>{
  const req=request({hostname:'127.0.0.1',port,path,method,headers:{Host:'pilot.example.invalid','X-Forwarded-Proto':'https',...headers,...(payload===undefined?{}:{'Content-Type':'application/json'})}},res=>{let body='';res.on('data',d=>body+=d);res.on('end',()=>resolve({status:res.statusCode??0,headers:res.headers,body}));});req.on('error',reject);req.setTimeout(3000,()=>req.destroy(Error('timeout')));req.end(payload===undefined?undefined:JSON.stringify(payload));
 });
 try{
  let ready=false;for(let i=0;i<80;i++){try{ready=(await call('/health')).status===200;if(ready)break;}catch{}await new Promise(r=>setTimeout(r,250));}expect(ready).toBe(true);
  for(const path of ['/','/api/workspace','/api/health','/assets/test.js'])expect((await call(path)).status).toBe(401);
  expect((await call('/',{Authorization:'Basic '+Buffer.from('pilot:wrong').toString('base64')})).status).toBe(401);
  expect((await call('/',{Authorization:auth,Host:'wrong.invalid'})).status).toBe(403);
  expect((await call('/',{Authorization:auth,'X-Forwarded-Proto':'http'})).status).toBe(403);
  expect((await call('/api/workspace',{Authorization:auth,Origin:'https://foreign.invalid'})).status).toBe(403);
  expect((await call('/api/workspace',{Authorization:auth},'PUT')).status).toBe(403);
  expect((await call('/api/workspace',{Authorization:auth,'Sec-Fetch-Site':'cross-site'})).status).toBe(403);
  for(const p of ['/api/ai/copilot','/API/AI/copilot','/api/cost/genesis-table','/api/geo/not-allowed'])expect((await call(p,{Authorization:auth,Origin:origin},'POST')).status,p).toBe(503);
  for(const p of ['/api/geo/geocode','/api/geo/building-context']){const denied=await call(p,{Authorization:auth,Origin:origin},'POST');expect(denied.status,p).toBe(403);expect(denied.body).toContain('Explicit GIS consent required');}
  expect((await call('/api/geo/geocode',{Authorization:auth,Origin:origin,'X-External-GIS-Consent':'confirmed'},'POST',{})).status).toBe(400);
  for(const p of ['/api/geo/geocode','/api/geo/building-context']){
   expect((await call(p,{Origin:origin,'X-External-GIS-Consent':'confirmed'},'POST',{})).status).toBe(401);
   expect((await call(p,{Authorization:auth,Origin:origin,'X-External-GIS-Consent':'confirmed'},'POST',{})).status).toBe(400);
   expect((await call(p,{Authorization:auth,Origin:'https://foreign.invalid','X-External-GIS-Consent':'confirmed'},'POST',{})).status).toBe(403);
  }
  const health=await call('/api/health',{Authorization:auth});expect(health.status).toBe(200);expect(JSON.parse(health.body).externalAiEnabled).toBe(false);expect(health.headers['x-robots-tag']).toContain('noindex');expect(health.headers['content-security-policy']).toContain("connect-src 'self'");
  const measurement={version:'RL-CGM-01',runId:'123e4567-e89b-42d3-a456-426614174000',caseId:'X',entries:[{id:'M01',elapsedMs:1200,outcome:'answered',answers:[24],correct:true,modules:['product_twin']},{id:'M02',elapsedMs:2200,outcome:'answered',answers:[47000,56500],correct:true,modules:['scenario_comparison']},{id:'M03',elapsedMs:1000,outcome:'answered',answers:['no'],correct:true,modules:['decision_compass']}],rating:4,status:'completed',totalTaskMs:4400};
  const mh={Authorization:auth,Origin:origin};
  expect((await call('/api/pilot/mission-results',{Origin:origin},'POST',measurement)).status).toBe(401);
  expect((await call('/api/pilot/mission-results',{Authorization:auth},'POST',measurement)).status).toBe(403);
  expect((await call('/api/pilot/mission-results',mh,'POST',{...measurement,totalTaskMs:1})).status).toBe(400);
  expect((await call('/api/pilot/mission-results',mh,'POST',{...measurement,email:'example@example.invalid'})).status).toBe(400);
  expect((await call('/api/pilot/mission-results',mh,'POST',measurement)).status).toBe(201);
  expect((await call('/api/pilot/mission-results',mh,'POST',measurement)).status).toBe(200);
  expect((await call('/api/pilot/mission-results',mh,'POST',{...measurement,rating:5})).status).toBe(409);
  const simple={version:'RL-SIMPLE-01',runId:'123e4567-e89b-42d3-a456-426614174001',entries:[{id:'S01',elapsedMs:1000,outcome:'answered',answer:'facade',correct:true},{id:'S02',elapsedMs:2000,outcome:'answered',answer:'repair',correct:true},{id:'S03',elapsedMs:1000,outcome:'answered',answer:'check',correct:true}],ease:5,usefulness:4,status:'completed',totalTaskMs:4000};
  expect((await call('/api/pilot/simple-results',{Origin:origin},'POST',simple)).status).toBe(401);
  expect((await call('/api/pilot/simple-results',{Authorization:auth},'POST',simple)).status).toBe(403);
  expect((await call('/api/pilot/simple-results',mh,'POST',{...simple,totalTaskMs:1})).status).toBe(400);
  expect((await call('/api/pilot/simple-results',mh,'POST',{...simple,address:'private'})).status).toBe(400);
  expect((await call('/api/pilot/simple-results',mh,'POST',simple)).status).toBe(201);
  expect((await call('/api/pilot/simple-results',mh,'POST',simple)).status).toBe(200);
  expect((await call('/api/pilot/simple-results',mh,'POST',{...simple,ease:4})).status).toBe(409);
  const initial=await call('/api/workspace',{Authorization:auth});expect(initial.status).toBe(200);
  const x=JSON.parse(initial.body);expect(x.state.projects[0].name).toBe('IHK SYNTHETIC X');
  const headers={Authorization:auth,Origin:origin,'X-Workspace-Revision':x.revision};
  const reset=await call('/api/pilot/reset',headers,'POST',{confirm:true,caseId:'Y'});expect(reset.status).toBe(200);
  const y=JSON.parse((await call('/api/workspace',{Authorization:auth})).body);expect(y.state.projects[0].name).toBe('IHK SYNTHETIC Y');expect(y.revision).not.toBe(x.revision);
  expect((await call('/api/pilot/reset',headers,'POST',{confirm:true,caseId:'X'})).status).toBe(409);
  expect((await call('/api/pilot/reset',{...headers,'X-Workspace-Revision':y.revision},'POST',{confirm:false,caseId:'X'})).status).toBe(400);
  expect((await call('/api/workspace',headers,'PUT',x.state)).status).toBe(409);
  expect((await call('/api/workspace/restore',{...headers,'X-Workspace-Revision':y.revision},'POST',{confirm:true,id:'old'})).status).toBe(403);
  expect(y.state.projects[0].decisions).toEqual([]);expect(readFileSync(sentinel,'utf8')).toBe('sentinel');
 }finally{child.kill();if(child.exitCode===null&&child.signalCode===null)await once(child,'exit');rmSync(dir,{recursive:true,force:true});}
},35000);
