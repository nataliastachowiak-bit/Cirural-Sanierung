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
  for(const p of ['/api/ai/copilot','/API/AI/copilot','/api/geo/geocode','/api/cost/genesis-table'])expect((await call(p,{Authorization:auth,Origin:origin},'POST')).status).toBe(503);
  const health=await call('/api/health',{Authorization:auth});expect(health.status).toBe(200);expect(JSON.parse(health.body).externalAiEnabled).toBe(false);expect(health.headers['x-robots-tag']).toContain('noindex');expect(health.headers['content-security-policy']).toContain("connect-src 'self'");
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
