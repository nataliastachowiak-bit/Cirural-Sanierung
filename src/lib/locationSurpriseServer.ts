import type { Express } from 'express';
import { createHash, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';

const digest = (v: string) => createHash('sha256').update(v).digest('hex');
const hex = z.string().regex(/^[a-f0-9]{64}$/);
const base64 = z.string().min(24).max(1_500_000).regex(/^[A-Za-z0-9+/]+={0,2}$/);
const imageSchema=z.object({proof:hex,iv:z.string().regex(/^[a-f0-9]{24}$/),cipher:base64}).strict();
const createSchema=imageSchema.extend({tokenHash:hex,revokeHash:hex,alternate:imageSchema.optional()}).strict().refine(d=>!d.alternate||d.proof!==d.alternate.proof,{message:'Distinct reference addresses required'});
const accessSchema = z.object({token:hex,proof:hex}).strict();
const revokeSchema = z.object({token:hex,revoke:hex}).strict();
const equal = (a:string,b:string) => timingSafeEqual(Buffer.from(a,'hex'),Buffer.from(b,'hex'));
const TTL = 24 * 60 * 60 * 1000;
type Entry = z.infer<typeof createSchema> & {expires:number; attempts:number};
export function mountLocationSurprise(app: Express) {
  const entries = new Map<string,Entry>();
  const purge = () => {for(const [id,e] of entries) if(e.expires<=Date.now())entries.delete(id);};
  const timer = setInterval(purge,60000);timer.unref();
  app.post('/api/pilot/location-surprise/create',(req,res)=>{
    purge();
    const p=createSchema.safeParse(req.body);
    if(!p.success)return res.status(400).json({error:'Invalid encrypted image'});
    if(entries.size>=20)return res.status(429).json({error:'Temporary sharing capacity reached'});
    if(entries.has(p.data.tokenHash))return res.status(409).json({error:'Duplicate invitation'});
    const expires=Date.now()+TTL;
    entries.set(p.data.tokenHash,{...p.data,expires,attempts:0});
    return res.status(201).json({expires});
  });
  app.post('/api/pilot/location-surprise/reveal',(req,res)=>{
    purge();const p=accessSchema.safeParse(req.body);
    if(!p.success)return res.status(400).json({error:'Invalid request'});
    const e=entries.get(digest(p.data.token));
    if(!e||e.attempts>=10)return res.status(404).json({error:'Invitation unavailable'});
    const matched=equal(e.proof,p.data.proof)?e:e.alternate&&equal(e.alternate.proof,p.data.proof)?e.alternate:null;
    if(!matched){e.attempts++;return res.status(404).json({error:'Invitation unavailable or address mismatch'});}
    return res.json({iv:matched.iv,cipher:matched.cipher,expires:e.expires});
  });
  app.post('/api/pilot/location-surprise/revoke',(req,res)=>{
    purge();const p=revokeSchema.safeParse(req.body);
    if(!p.success)return res.status(400).json({error:'Invalid request'});
    const id=digest(p.data.token),e=entries.get(id);
    if(!e||!equal(e.revokeHash,digest(p.data.revoke)))return res.status(404).json({error:'Invitation unavailable'});
    entries.delete(id);return res.json({ok:true});
  });
}
