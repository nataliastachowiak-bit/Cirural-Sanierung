import type { Express } from 'express';
import { createHash, timingSafeEqual } from 'node:crypto';
import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand, ListObjectsV2Command } from '@aws-sdk/client-s3';
import { z } from 'zod';

const digest=(v:string)=>createHash('sha256').update(v).digest('hex');
const hex=z.string().regex(/^[a-f0-9]{64}$/);
const base64=z.string().min(24).max(1_500_000).regex(/^[A-Za-z0-9+/]+={0,2}$/);
const imageSchema=z.object({proof:hex,iv:z.string().regex(/^[a-f0-9]{24}$/),cipher:base64}).strict();
const recordSchema=imageSchema.extend({tokenHash:hex,revokeHash:hex,alternate:imageSchema.optional()}).strict();
const createSchema=recordSchema.refine(d=>!d.alternate||d.proof!==d.alternate.proof,{message:'Distinct reference addresses required'});
const accessSchema=z.object({token:hex,proof:hex}).strict();
const revokeSchema=z.object({token:hex,revoke:hex}).strict();
const equal=(a:string,b:string)=>timingSafeEqual(Buffer.from(a,'hex'),Buffer.from(b,'hex'));
const TTL=24*60*60*1000;
const prefix='resource-loop/private-location/v1/';
const entrySchema=recordSchema.extend({expires:z.number().int().nullable()}).strict();
type Entry=z.infer<typeof entrySchema>;
export interface LocationStore {
  durable:boolean;
  get(id:string):Promise<Entry|null>;
  create(entry:Entry):Promise<'created'|'duplicate'|'full'>;
  remove(id:string):Promise<void>;
}
export function temporaryLocationStore():LocationStore {
  const entries=new Map<string,Entry>();
  const purge=()=>{for(const [id,e] of entries)if(e.expires!==null&&e.expires<=Date.now())entries.delete(id);};
  return {durable:false,async get(id){purge();return entries.get(id)??null;},async create(e){purge();if(entries.has(e.tokenHash))return 'duplicate';if(entries.size>=20)return 'full';entries.set(e.tokenHash,e);return 'created';},async remove(id){entries.delete(id);}};
}
export function configuredLocationStore(env=process.env):LocationStore {
  const account=env.RESOURCELOOP_R2_ACCOUNT_ID;
  const bucket=env.RESOURCELOOP_R2_BUCKET;
  const accessKeyId=env.RESOURCELOOP_R2_ACCESS_KEY_ID;
  const secretAccessKey=env.RESOURCELOOP_R2_SECRET_ACCESS_KEY;
  const jurisdiction=env.RESOURCELOOP_R2_JURISDICTION??'eu';
  if(!account&&!bucket&&!accessKeyId&&!secretAccessKey&&env.RESOURCELOOP_LOCATION_REQUIRE_DURABLE!=='enabled')return temporaryLocationStore();
  if(!['eu','default'].includes(jurisdiction)||!account||!bucket||!accessKeyId||!secretAccessKey||!/^[a-f0-9]{32}$/i.test(account)||!/^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/.test(bucket)){
    // Invalid configuration is not permission to silently use temporary storage.
    return {durable:true,async get(){throw Error('Storage unavailable');},async create(){throw Error('Storage unavailable');},async remove(){throw Error('Storage unavailable');}};
  }
  const client=new S3Client({region:'auto',endpoint:'https://'+account+(jurisdiction==='eu'?'.eu':'')+'.r2.cloudflarestorage.com',credentials:{accessKeyId,secretAccessKey},forcePathStyle:true,maxAttempts:2,requestChecksumCalculation:'WHEN_REQUIRED',responseChecksumValidation:'WHEN_REQUIRED'});
  const sendOptions=()=>({abortSignal:AbortSignal.timeout(12000)});
  const key=(id:string)=>prefix+id+'.json';
  let queue=Promise.resolve();
  return {
    durable:true,
    async get(id){
      try{
        const result=await client.send(new GetObjectCommand({Bucket:bucket,Key:key(id)}),sendOptions());
        if(!result.Body||result.ContentLength===undefined||result.ContentLength>3_100_000)throw Error('Invalid storage object');
        const parsed=entrySchema.parse(JSON.parse(await result.Body.transformToString()));
        if(parsed.tokenHash!==id||parsed.expires!==null)throw Error('Invalid storage record');
        return parsed;
      }catch(e){if((e as {name?:string}).name==='NoSuchKey')return null;throw e;}
    },
    async create(entry){
      const task=queue.then(async():Promise<'created'|'duplicate'|'full'>=>{
        const listed=await client.send(new ListObjectsV2Command({Bucket:bucket,Prefix:prefix,MaxKeys:20}),sendOptions());
        if((listed.KeyCount??0)>=20)return 'full';
        try{
          await client.send(new PutObjectCommand({Bucket:bucket,Key:key(entry.tokenHash),Body:JSON.stringify(entry),ContentType:'application/json',CacheControl:'no-store',IfNoneMatch:'*'}),sendOptions());
          return 'created';
        }catch(e){if((e as {$metadata?:{httpStatusCode?:number}}).$metadata?.httpStatusCode===412)return 'duplicate';throw e;}
      });
      queue=task.then(()=>{},()=>{});
      return task;
    },
    async remove(id){await client.send(new DeleteObjectCommand({Bucket:bucket,Key:key(id)}),sendOptions());}
  };
}
export function mountLocationSurprise(app:Express,store:LocationStore=configuredLocationStore()){
  // Temporary throttling, not permanent destruction after a typo. Global bounded map.
  const attempts=new Map<string,{count:number;until:number}>();
  const limited=(id:string)=>{const a=attempts.get(id);if(a&&a.until>Date.now())return a.count>=10;attempts.delete(id);return false;};
  const failed=(id:string)=>{if(attempts.size>=1000&&!attempts.has(id))attempts.delete(attempts.keys().next().value!);const a=attempts.get(id);attempts.set(id,{count:(a?.count??0)+1,until:a?.until??Date.now()+15*60*1000});};
  const unavailable={error:'Private image storage unavailable'};
  app.get('/api/pilot/location-surprise/storage',(_req,res)=>res.json({storage:store.durable?'DURABLE_CONFIGURED':'TEMPORARY'}));
  app.post('/api/pilot/location-surprise/create',async(req,res)=>{
    const p=createSchema.safeParse(req.body);
    if(!p.success)return res.status(400).json({error:'Invalid encrypted image'});
    const expires=store.durable?null:Date.now()+TTL;
    try{
      const result=await store.create({...p.data,expires});
      if(result==='full')return res.status(429).json({error:'Sharing capacity reached'});
      if(result==='duplicate')return res.status(409).json({error:'Duplicate invitation'});
      return res.status(201).json({expires,storage:store.durable?'DURABLE':'TEMPORARY'});
    }catch{return res.status(503).json(unavailable);}
  });
  app.post('/api/pilot/location-surprise/reveal',async(req,res)=>{
    const p=accessSchema.safeParse(req.body);
    if(!p.success)return res.status(400).json({error:'Invalid request'});
    const id=digest(p.data.token);
    if(limited(id))return res.status(429).json({error:'Please retry later'});
    try{
      const e=await store.get(id);
      if(!e||(e.expires!==null&&e.expires<=Date.now()))return res.status(404).json({error:'Invitation unavailable'});
      const matched=equal(e.proof,p.data.proof)?e:e.alternate&&equal(e.alternate.proof,p.data.proof)?e.alternate:null;
      if(!matched){failed(id);return res.status(404).json({error:'Invitation unavailable or address mismatch'});}
      attempts.delete(id);
      return res.json({iv:matched.iv,cipher:matched.cipher,expires:e.expires});
    }catch{return res.status(503).json(unavailable);}
  });
  app.post('/api/pilot/location-surprise/revoke',async(req,res)=>{
    const p=revokeSchema.safeParse(req.body);
    if(!p.success)return res.status(400).json({error:'Invalid request'});
    const id=digest(p.data.token);
    try{
      const e=await store.get(id);
      if(!e||!equal(e.revokeHash,digest(p.data.revoke)))return res.status(404).json({error:'Invitation unavailable'});
      await store.remove(id);attempts.delete(id);return res.json({ok:true});
    }catch{return res.status(503).json(unavailable);}
  });
}
