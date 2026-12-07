import fs from 'node:fs';
import path from 'node:path';
import {createHash,randomUUID} from 'node:crypto';
import {validateWorkspace} from './workspaceValidation';
export const revisionOf=(raw:string)=>createHash('sha256').update(raw).digest('hex');
const validId=/^\d{13}-[a-f0-9-]{36}$/;
const maxBytes=32*1024*1024;
function validateRaw(raw:string){
 if(Buffer.byteLength(raw)>maxBytes||!validateWorkspace(JSON.parse(raw)))throw Error('Invalid workspace snapshot');
}
export function saveAtomic(file:string,raw:string){
 const tmp=file+'.'+randomUUID()+'.tmp';
 try{fs.writeFileSync(tmp,raw,{encoding:'utf8',mode:0o600,flag:'wx'});fs.renameSync(tmp,file);}finally{if(fs.existsSync(tmp))fs.unlinkSync(tmp);}
}
export function createBackup(dir:string,raw:string){
 validateRaw(raw);
 fs.mkdirSync(dir,{recursive:true,mode:0o700});
 const id=String(Date.now())+'-'+randomUUID();
 const snapshot={version:1,id,createdAt:new Date().toISOString(),sha256:revisionOf(raw),raw};
 saveAtomic(path.join(dir,id+'.json'),JSON.stringify(snapshot));
 return {id,createdAt:snapshot.createdAt,sha256:snapshot.sha256};
}
export function readBackup(dir:string,id:string){
 if(!validId.test(id))throw Error('Invalid backup ID');
 const file=path.join(dir,id+'.json');
 const stat=fs.lstatSync(file);
 if(!stat.isFile()||stat.size>maxBytes*2)throw Error('Invalid backup file');
 const data=JSON.parse(fs.readFileSync(file,'utf8'));
 if(data.version!==1||data.id!==id||typeof data.raw!=='string'||typeof data.createdAt!=='string'||revisionOf(data.raw)!==data.sha256)throw Error('Backup integrity check failed');
 validateRaw(data.raw);
 return {id,createdAt:data.createdAt as string,sha256:data.sha256 as string,raw:data.raw as string};
}
export function listBackups(dir:string){
 if(!fs.existsSync(dir))return [];
 return fs.readdirSync(dir).filter(n=>n.endsWith('.json')&&validId.test(n.slice(0,-5))).sort().reverse().map(n=>{
 const id=n.slice(0,-5);
 try{const b=readBackup(dir,id);return {id,createdAt:b.createdAt,sha256:b.sha256,integrity:'VERIFIED'};}
 catch{return {id,createdAt:null,sha256:null,integrity:'INVALID'};}
 });
}
export function restoreBackup(dir:string,file:string,id:string,expected:string){
 const current=fs.existsSync(file)?fs.readFileSync(file,'utf8'):null;
 if((current===null?'EMPTY':revisionOf(current))!==expected)return {conflict:true as const};
 const selected=readBackup(dir,id);
 if(current!==null)createBackup(dir,current);
 saveAtomic(file,selected.raw);
 return {conflict:false as const,revision:selected.sha256};
}
