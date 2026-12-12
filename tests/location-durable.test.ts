import {test,expect,vi} from 'vitest';
import express from 'express';
import {createHash} from 'node:crypto';
import {once} from 'node:events';
import {configuredLocationStore,mountLocationSurprise,temporaryLocationStore,type LocationStore} from '../src/lib/locationSurpriseServer';

const remote=vi.hoisted(()=>({objects:new Map<string,string>(),fail:false}));
vi.mock('@aws-sdk/client-s3',async importOriginal=>{
 const original=await importOriginal<typeof import('@aws-sdk/client-s3')>();
 return {...original,S3Client:class {
  async send(command:{input:{Key?:string;Body?:string;Prefix?:string;IfNoneMatch?:string}}){
   if(remote.fail)throw Error('Synthetic R2 outage');
   const input=command.input,key=input.Key??'';
   if(command instanceof original.ListObjectsV2Command)return {KeyCount:[...remote.objects.keys()].filter(k=>k.startsWith(input.Prefix??'')).length};
   if(command instanceof original.PutObjectCommand){
    expect(input.IfNoneMatch).toBe('*');
    if(remote.objects.has(key))throw {$metadata:{httpStatusCode:412}};
    remote.objects.set(key,String(input.Body));return {};
   }
   if(command instanceof original.GetObjectCommand){
    const value=remote.objects.get(key);if(value===undefined)throw {name:'NoSuchKey'};
    return {ContentLength:Buffer.byteLength(value),Body:{transformToString:async()=>value}};
   }
   if(command instanceof original.DeleteObjectCommand){remote.objects.delete(key);return {};}
   throw Error('Unexpected storage command');
  }
 }};
});
const hash=(v:string)=>createHash('sha256').update(v).digest('hex');
const token='a'.repeat(64),revoke='b'.repeat(64);
const first={proof:hash('synthetic address A'),iv:'1'.repeat(24),cipher:Buffer.from('synthetic ciphertext A').toString('base64')};
const second={proof:hash('synthetic address B'),iv:'2'.repeat(24),cipher:Buffer.from('synthetic ciphertext B').toString('base64')};
const payload={tokenHash:hash(token),revokeHash:hash(revoke),...first,alternate:second};
const env={RESOURCELOOP_R2_ACCOUNT_ID:'f'.repeat(32),RESOURCELOOP_R2_BUCKET:'synthetic-private',RESOURCELOOP_R2_ACCESS_KEY_ID:'synthetic',RESOURCELOOP_R2_SECRET_ACCESS_KEY:'synthetic',RESOURCELOOP_LOCATION_REQUIRE_DURABLE:'enabled'};
async function withServer(store:LocationStore,run:(call:(path:string,body?:unknown)=>Promise<{status:number;data:any}>)=>Promise<void>){
 const app=express();app.use(express.json({limit:'4mb'}));mountLocationSurprise(app,store);
 const server=app.listen(0,'127.0.0.1');await once(server,'listening');
 const addr=server.address();if(!addr||typeof addr==='string')throw Error('No port');
 const call=async(path:string,body?:unknown)=>{
  const response=await fetch('http://127.0.0.1:'+addr.port+'/api/pilot/location-surprise/'+path,{method:body===undefined?'GET':'POST',headers:{'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)});
  return {status:response.status,data:await response.json()};
 };
 try{await run(call);}finally{server.closeAllConnections();await new Promise<void>(resolve=>server.close(()=>resolve()));}
}
test('mocked R2 survives new server and adapter, retains distinct ciphertext, supports verified deletion and rejects failed writes',async()=>{
 remote.objects.clear();remote.fail=false;
 await withServer(configuredLocationStore(env),async call=>{
  expect((await call('storage')).data.storage).toBe('DURABLE_CONFIGURED');
  expect(await call('create',payload)).toEqual({status:201,data:{expires:null,storage:'DURABLE'}});
  expect((await call('create',payload)).status).toBe(409);
  expect(remote.objects.size).toBe(1);
  const object=[...remote.objects.values()][0];
  expect(object).not.toContain(token);expect(object).not.toContain(revoke);expect(object).not.toContain('synthetic address');
  expect(JSON.parse(object).expires).toBeNull();
 });
 await withServer(configuredLocationStore(env),async call=>{
  for(const image of [first,second]){
   const result=await call('reveal',{token,proof:image.proof});
   expect(result).toEqual({status:200,data:{iv:image.iv,cipher:image.cipher,expires:null}});
  }
  expect((await call('revoke',{token,revoke:'c'.repeat(64)})).status).toBe(404);
  remote.fail=true;
  expect((await call('reveal',{token,proof:first.proof})).status).toBe(503);
  expect((await call('create',{...payload,tokenHash:hash('another synthetic token')})).status).toBe(503);
  expect((await call('revoke',{token,revoke})).status).toBe(503);
  remote.fail=false;
  expect((await call('revoke',{token,revoke})).status).toBe(200);
 });
 await withServer(configuredLocationStore(env),async call=>{
  expect((await call('reveal',{token,proof:first.proof})).status).toBe(404);
  expect(remote.objects.size).toBe(0);
 });
});
test('required durable storage fails closed; temporary mode is labeled and expires',async()=>{
 await withServer(configuredLocationStore({RESOURCELOOP_LOCATION_REQUIRE_DURABLE:'enabled'}),async call=>{
  expect((await call('create',payload)).status).toBe(503);
 });
 await withServer(temporaryLocationStore(),async call=>{
  expect((await call('storage')).data.storage).toBe('TEMPORARY');
  const result=await call('create',payload);expect(result.status).toBe(201);
  expect(result.data.storage).toBe('TEMPORARY');expect(result.data.expires).toBeGreaterThan(Date.now());
 });
});
