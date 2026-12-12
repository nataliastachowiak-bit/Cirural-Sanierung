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
 const env={...process.env,PORT:String(port),NODE_ENV:'production',RESOURCELOOP_PILOT:'enabled',RESOURCELOOP_PILOT_ORIGIN:origin,RESOURCELOOP_PILOT_PASSWORD_SHA256:createHash('sha256').update(password).digest('hex'),RESOURCELOOP_EXTERNAL_AI:'disabled',RESOURCELOOP_DATA_DIR:dir,RESOURCELOOP_VALIDATION_SHEET_ID:'',RESOURCELOOP_SHEETS_SERVICE_ACCOUNT_JSON:'',RESOURCELOOP_VALIDATION_DATABASE_URL:'',RESOURCELOOP_VALIDATION_REVIEW_DATABASE_URL:'',RESOURCELOOP_VALIDATION_REVIEW_SHA256:'',RESOURCELOOP_VALIDATION_REQUIRE_DURABLE:'disabled'};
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
  const navigation={'Sec-Fetch-Site':'cross-site','Sec-Fetch-Mode':'navigate','Sec-Fetch-Dest':'document'};
  expect((await call('/',navigation)).status).toBe(401);
  expect((await call('/',{...navigation,Authorization:auth})).status).toBe(200);
  // Permit authenticated document entry from external links, never cross-origin API access.
  expect((await call('/validation?utm_source=chatgpt.com',navigation)).status).toBe(401);
  expect((await call('/validation?utm_source=chatgpt.com',{...navigation,Authorization:auth})).status).toBe(200);
  expect((await call('/validation',{...navigation,Authorization:auth,Origin:'https://foreign.invalid'})).status).toBe(403);
  expect((await call('/validation',{...navigation,Authorization:auth,'Sec-Fetch-Dest':'iframe'})).status).toBe(403);
  expect((await call('/api/pilot/validation/results',{...navigation,Authorization:auth})).status).toBe(403);
  expect((await call('/api/pilot/validation/classify',{...navigation,Authorization:auth,Origin:'https://foreign.invalid'},'POST',{})).status).toBe(403);
  expect((await call('/api/workspace',{...navigation,Authorization:auth})).status).toBe(403);
  expect((await call('/api/pilot/location-surprise/create',{...navigation,Authorization:auth,Origin:'https://foreign.invalid'},'POST',{})).status).toBe(403);
  expect((await call('/',{...navigation,Authorization:auth,Origin:'https://foreign.invalid'})).status).toBe(403);
  expect((await call('/',{...navigation,Authorization:auth,'Sec-Fetch-Dest':'iframe'})).status).toBe(403);
  for(const p of ['/api/ai/copilot','/API/AI/copilot','/api/cost/genesis-table','/api/geo/not-allowed'])expect((await call(p,{Authorization:auth,Origin:origin},'POST')).status,p).toBe(503);
  for(const p of ['/api/geo/geocode','/api/geo/building-context']){const denied=await call(p,{Authorization:auth,Origin:origin},'POST');expect(denied.status,p).toBe(403);expect(denied.body).toContain('Explicit GIS consent required');}
  expect((await call('/api/geo/geocode',{Authorization:auth,Origin:origin,'X-External-GIS-Consent':'confirmed'},'POST',{})).status).toBe(400);
  for(const p of ['/api/geo/geocode','/api/geo/building-context']){
   expect((await call(p,{Origin:origin,'X-External-GIS-Consent':'confirmed'},'POST',{})).status).toBe(401);
   expect((await call(p,{Authorization:auth,Origin:origin,'X-External-GIS-Consent':'confirmed'},'POST',{})).status).toBe(400);
   expect((await call(p,{Authorization:auth,Origin:'https://foreign.invalid','X-External-GIS-Consent':'confirmed'},'POST',{})).status).toBe(403);
  }
  for(const p of ['/validation','/api/pilot/validation/results','/api/pilot/validation/export.xlsx','/api/pilot/validation/backup.json'])expect((await call(p)).status,p).toBe(401);
  for(const p of ['/api/pilot/validation/results','/api/pilot/validation/export.xlsx','/api/pilot/validation/backup.json']){
   expect((await call(p,{Authorization:auth})).status,p).toBe(503);
   expect((await call(p,{Authorization:auth,'Sec-Fetch-Site':'cross-site'})).status,p).toBe(403);
  }
  const health=await call('/api/health',{Authorization:auth});expect(health.status).toBe(200);expect(JSON.parse(health.body).externalAiEnabled).toBe(false);expect(health.headers['x-robots-tag']).toContain('noindex');expect(health.headers['content-security-policy']).toContain("connect-src 'self'");
  const measurement={version:'RL-CGM-01',runId:'123e4567-e89b-42d3-a456-426614174000',caseId:'X',entries:[{id:'M01',elapsedMs:1200,outcome:'answered',answers:[24],correct:true,modules:['product_twin']},{id:'M02',elapsedMs:2200,outcome:'answered',answers:[47000,56500],correct:true,modules:['scenario_comparison']},{id:'M03',elapsedMs:1000,outcome:'answered',answers:['no'],correct:true,modules:['decision_compass']}],rating:4,status:'completed',totalTaskMs:4400};
  const mh={Authorization:auth,Origin:origin};
  const hash=(x:string)=>createHash('sha256').update(x).digest('hex');
  const token='a'.repeat(64), revoke='b'.repeat(64), p1=hash('synthetic-address-one'),p2=hash('synthetic-address-two');
  const first={proof:p1,iv:'1'.repeat(24),cipher:Buffer.from('synthetic image payload one').toString('base64')};
  const second={proof:p2,iv:'2'.repeat(24),cipher:Buffer.from('synthetic image payload two').toString('base64')};
  const setup={tokenHash:hash(token),revokeHash:hash(revoke),...first,alternate:second};
  const loc='/api/pilot/location-surprise/';
  expect((await call(loc+'create',{Origin:origin},'POST',setup)).status).toBe(401);
  expect((await call(loc+'create',mh,'POST',{...setup,alternate:{...second,proof:p1}})).status).toBe(400);
  expect((await call(loc+'create',mh,'POST',setup)).status).toBe(201);
  expect((await call(loc+'reveal',mh,'POST',{token,proof:hash('wrong')})).status).toBe(404);
  for(const image of [first,second]){const result=await call(loc+'reveal',mh,'POST',{token,proof:image.proof});expect(result.status).toBe(200);expect(JSON.parse(result.body).cipher).toBe(image.cipher);expect(JSON.parse(result.body).iv).toBe(image.iv);}
  expect((await call(loc+'revoke',mh,'POST',{token,revoke})).status).toBe(200);
  expect((await call(loc+'reveal',mh,'POST',{token,proof:p2})).status).toBe(404);

  expect((await call('/api/pilot/mission-results',{Origin:origin},'POST',measurement)).status).toBe(401);
  expect((await call('/api/pilot/mission-results',{Authorization:auth},'POST',measurement)).status).toBe(403);
  expect((await call('/api/pilot/mission-results',mh,'POST',{...measurement,totalTaskMs:1})).status).toBe(400);
  expect((await call('/api/pilot/mission-results',mh,'POST',{...measurement,email:'example@example.invalid'})).status).toBe(400);
  expect((await call('/api/pilot/mission-results',mh,'POST',measurement)).status).toBe(201);
  expect((await call('/api/pilot/mission-results',mh,'POST',measurement)).status).toBe(200);
  expect((await call('/api/pilot/mission-results',mh,'POST',{...measurement,rating:5})).status).toBe(409);
  const entry=await call('/participant?case=X');expect(entry.status).toBe(200);expect(entry.headers['www-authenticate']).toBeUndefined();expect(entry.body).toContain('id="root"');
  expect((await call('/participant?case=Y')).status).toBe(200);
  expect((await call('/api/participant/session',{Origin:'https://foreign.invalid'},'POST',{})).status).toBe(403);
  expect((await call('/api/participant/session',{},'POST',{})).status).toBe(403);
  const a=await call('/api/participant/session',{Origin:origin},'POST',{}),b=await call('/api/participant/session',{Origin:origin},'POST',{});
  expect(a.status).toBe(201);expect(b.status).toBe(201);
  const tokenA=JSON.parse(a.body).token,tokenB=JSON.parse(b.body).token;expect(tokenA).not.toBe(tokenB);
  const ha={Origin:origin,'X-Participant-Session':tokenA},hb={Origin:origin,'X-Participant-Session':tokenB};
  const gis='/api/participant/gis/geocode';
  expect(entry.headers['content-security-policy']).toContain('https://tile.openstreetmap.org');
  expect((await call(gis,{Origin:origin,'X-External-GIS-Consent':'confirmed'},'POST',{})).status).toBe(403);
  expect((await call(gis,ha,'POST',{})).status).toBe(403);
  expect((await call(gis,{...ha,Origin:'https://foreign.invalid','X-External-GIS-Consent':'confirmed'},'POST',{})).status).toBe(403);
  const gh={...ha,'X-External-GIS-Consent':'confirmed'};
  for(let i=0;i<4;i++)expect((await call(gis,gh,'POST',{city:'Berlin',country:'Frankreich'})).status).toBe(400);
  expect((await call(gis,gh,'POST',{})).status).toBe(429);
  expect((await call(gis,{...hb,'X-External-GIS-Consent':'confirmed'},'POST',{})).status).toBe(400);
  const mx={...measurement,runId:'123e4567-e89b-42d3-a456-426614174001'};
  const my={...measurement,runId:'123e4567-e89b-42d3-a456-426614174002',caseId:'Y',entries:measurement.entries.map((e,i)=>i===1?{...e,answers:[48000,57500]}:e)};
  expect((await call('/api/participant/mission-results',{Origin:origin},'POST',mx)).status).toBe(403);
  expect((await call('/api/participant/mission-results',ha,'POST',{...mx,email:'example@example.invalid'})).status).toBe(400);
  const parallel=await Promise.all([call('/api/participant/mission-results',ha,'POST',mx),call('/api/participant/mission-results',hb,'POST',my)]);
  expect(parallel.map(v=>v.status)).toEqual([201,201]);
  expect((await call('/api/participant/mission-results',ha,'POST',mx)).status).toBe(200);
  expect((await call('/api/participant/mission-results',ha,'POST',my)).status).toBe(409);
  expect((await call('/api/participant/mission-results',hb,'POST',{...my,rating:5})).status).toBe(409);
  for(const p of ['/api/workspace','/api/pilot/location-surprise/reveal','/api/pilot/location-surprise/create','/api/geo/geocode','/api/ai/copilot'])expect((await call(p,ha,'POST',{})).status,p).toBe(401);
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
