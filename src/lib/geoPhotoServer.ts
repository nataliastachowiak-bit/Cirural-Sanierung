import type { Express } from 'express';
import { createHash } from 'node:crypto';
import { Pool } from 'pg';
import { z } from 'zod';

const hex = z.string().regex(/^[a-f0-9]{64}$/);
const uuid = z.string().uuid();
const digest = (s:string) => createHash('sha256').update(s).digest('hex');
const room = z.object({ roomId:uuid, readerHash:hex, writerHash:hex }).strict().refine(v=>v.readerHash!==v.writerHash);
const access = z.object({roomId:uuid, token:hex}).strict();
const encrypted = z.object({photoId:uuid, iv:z.string().regex(/^[a-f0-9]{24}$/), cipher:z.string().min(24).max(1_500_000).regex(/^[A-Za-z0-9+/]+={0,2}$/)}).strict();
const upload = access.extend({photo:encrypted}).strict();
let pool:Pool|undefined;
function db(){
  const connectionString=process.env.RESOURCELOOP_GEOPHOTO_DATABASE_URL?.trim();
  if(!connectionString)throw Error('GeoPhoto database not configured');
  if(!pool){
    pool=new Pool({connectionString,max:2,connectionTimeoutMillis:5000,idleTimeoutMillis:10000,statement_timeout:5000,query_timeout:7000});
    pool.on('error',()=>{});
  }
  return pool;
}

// Mount only behind the protected pilot authentication and same-origin middleware.
// Addresses, captions, GPS and images are encrypted client-side; no plaintext is stored.
export function mountGeoPhoto(app:Express){
  const prefix='/api/pilot/geophoto';
  app.post(prefix+'/create',async(req,res)=>{
    const p=room.safeParse(req.body);
    if(!p.success)return res.status(400).json({error:'Invalid room'});
    try{
      const result=await db().query('INSERT INTO resourceloop_geophoto.rooms (room_id,reader_hash,writer_hash) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING RETURNING room_id',[p.data.roomId,p.data.readerHash,p.data.writerHash]);
      if(result.rowCount!==1)return res.status(409).json({error:'Room exists'});
      return res.status(201).json({ok:true});
    }catch{return res.status(503).json({error:'GeoPhoto storage unavailable'});}
  });
  app.post(prefix+'/list',async(req,res)=>{
    const p=access.safeParse(req.body);
    if(!p.success)return res.status(400).json({error:'Invalid request'});
    try{
      const auth=await db().query('SELECT room_id FROM resourceloop_geophoto.rooms WHERE room_id=$1 AND (reader_hash=$2 OR writer_hash=$2)',[p.data.roomId,digest(p.data.token)]);
      if(auth.rowCount!==1)return res.status(404).json({error:'Room unavailable'});
      const rows=await db().query('SELECT photo_id AS "photoId",created_at AS "createdAt" FROM resourceloop_geophoto.photos WHERE room_id=$1 ORDER BY created_at,photo_id LIMIT 30',[p.data.roomId]);
      return res.json({photos:rows.rows});
    }catch{return res.status(503).json({error:'GeoPhoto storage unavailable'});}
  });
  app.post(prefix+'/get',async(req,res)=>{
    const p=access.extend({photoId:uuid}).strict().safeParse(req.body);
    if(!p.success)return res.status(400).json({error:'Invalid request'});
    try{
      const r=await db().query('SELECT p.photo_id AS "photoId",p.iv,p.cipher FROM resourceloop_geophoto.photos p JOIN resourceloop_geophoto.rooms r ON p.room_id=r.room_id WHERE r.room_id=$1 AND (r.reader_hash=$2 OR r.writer_hash=$2) AND p.photo_id=$3',[p.data.roomId,digest(p.data.token),p.data.photoId]);
      if(r.rowCount!==1)return res.status(404).json({error:'Photo unavailable'});
      return res.json(r.rows[0]);
    }catch{return res.status(503).json({error:'GeoPhoto storage unavailable'});}
  });
  app.post(prefix+'/upload',async(req,res)=>{
    const p=upload.safeParse(req.body);
    if(!p.success)return res.status(400).json({error:'Invalid encrypted photo'});
    const {roomId,token,photo}=p.data;
    let client: import('pg').PoolClient | undefined;
    try{
      client=await db().connect();
      await client.query('BEGIN');
      await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',[roomId]);
      const authorized=await client.query('SELECT room_id FROM resourceloop_geophoto.rooms WHERE room_id=$1 AND writer_hash=$2',[roomId,digest(token)]);
      if(authorized.rowCount!==1){await client.query('ROLLBACK');return res.status(404).json({error:'Write access unavailable'});}
      const old=await client.query<{same:boolean}>('SELECT (iv=$3 AND cipher=$4) AS same FROM resourceloop_geophoto.photos WHERE room_id=$1 AND photo_id=$2',[roomId,photo.photoId,photo.iv,photo.cipher]);
      if(old.rowCount){await client.query('COMMIT');return res.status(old.rows[0].same?200:409).json({ok:old.rows[0].same});}
      const count=await client.query<{count:string}>('SELECT count(*)::text AS count FROM resourceloop_geophoto.photos WHERE room_id=$1',[roomId]);
      if(Number(count.rows[0].count)>=30){await client.query('ROLLBACK');return res.status(409).json({error:'Room photo limit reached'});}
      await client.query('INSERT INTO resourceloop_geophoto.photos (room_id,photo_id,iv,cipher) VALUES ($1,$2,$3,$4)',[roomId,photo.photoId,photo.iv,photo.cipher]);
      await client.query('COMMIT');
      return res.status(201).json({ok:true});
    }catch{if(client)await client.query('ROLLBACK').catch(()=>{});return res.status(503).json({error:'GeoPhoto storage unavailable'});}
    finally{client?.release();}
  });
  app.post(prefix+'/remove',async(req,res)=>{
    const p=access.extend({photoId:uuid}).strict().safeParse(req.body);
    if(!p.success)return res.status(400).json({error:'Invalid request'});
    try{
      const r=await db().query('DELETE FROM resourceloop_geophoto.photos p USING resourceloop_geophoto.rooms r WHERE p.room_id=r.room_id AND r.room_id=$1 AND r.writer_hash=$2 AND p.photo_id=$3',[p.data.roomId,digest(p.data.token),p.data.photoId]);
      return res.status(r.rowCount===1?200:404).json({ok:r.rowCount===1});
    }catch{return res.status(503).json({error:'GeoPhoto storage unavailable'});}
  });
  app.post(prefix+'/revoke',async(req,res)=>{
    const p=access.safeParse(req.body);
    if(!p.success)return res.status(400).json({error:'Invalid request'});
    try{
      const r=await db().query('DELETE FROM resourceloop_geophoto.rooms WHERE room_id=$1 AND writer_hash=$2',[p.data.roomId,digest(p.data.token)]);
      return res.status(r.rowCount===1?200:404).json({ok:r.rowCount===1});
    }catch{return res.status(503).json({error:'GeoPhoto storage unavailable'});}
  });
}
