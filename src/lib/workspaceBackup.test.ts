import {describe,it,expect} from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createDemoSeed} from '../data/demoSeed';
import {createBackup,readBackup,listBackups,restoreBackup,saveAtomic,revisionOf} from './workspaceBackup';
const fixture=()=>{const root=fs.mkdtempSync(path.join(os.tmpdir(),'rl-backup-'));const dir=path.join(root,'backups'),file=path.join(root,'workspace.json');const state=createDemoSeed();const a=JSON.stringify(state);state.projects[0].name='Synthetic update';const b=JSON.stringify(state);return {root,dir,file,a,b};};
function testFixture(fn:(f:ReturnType<typeof fixture>)=>void){const f=fixture();try{fn(f);}finally{fs.rmSync(f.root,{recursive:true,force:true});}}
describe('QA-09 backup recovery',()=>{
 it('creates distinct verified versions',()=>testFixture(({dir,a,b})=>{const x=createBackup(dir,a),y=createBackup(dir,b);expect(x.id).not.toBe(y.id);expect(listBackups(dir).map(x=>x.integrity)).toEqual(['VERIFIED','VERIFIED']);expect(readBackup(dir,x.id).raw).toBe(a);}));
 it('rejects invalid workspace snapshots',()=>testFixture(({dir})=>expect(()=>createBackup(dir,'{}')).toThrow()));
 it('rejects traversal',()=>testFixture(({dir})=>expect(()=>readBackup(dir,'../workspace')).toThrow()));
 it('detects changed snapshot content',()=>testFixture(({dir,a,b})=>{const x=createBackup(dir,a);const file=path.join(dir,x.id+'.json');const data=JSON.parse(fs.readFileSync(file,'utf8'));data.raw=b;fs.writeFileSync(file,JSON.stringify(data));expect(()=>readBackup(dir,x.id)).toThrow();expect(listBackups(dir)[0].integrity).toBe('INVALID');}));
 it('restores selected version and preserves current state',()=>testFixture(({dir,file,a,b})=>{const x=createBackup(dir,a);saveAtomic(file,b);expect(restoreBackup(dir,file,x.id,revisionOf(b))).toEqual({conflict:false,revision:revisionOf(a)});expect(fs.readFileSync(file,'utf8')).toBe(a);expect(listBackups(dir).some(x=>x.sha256===revisionOf(b))).toBe(true);}));
 it('rejects stale restore without changing current state',()=>testFixture(({dir,file,a,b})=>{const x=createBackup(dir,a);saveAtomic(file,b);expect(restoreBackup(dir,file,x.id,revisionOf(a))).toEqual({conflict:true});expect(fs.readFileSync(file,'utf8')).toBe(b);}));
 it('rejects invalid target without changing current state',()=>testFixture(({dir,file,a,b})=>{const x=createBackup(dir,a);saveAtomic(file,b);fs.writeFileSync(path.join(dir,x.id+'.json'),'{}');expect(()=>restoreBackup(dir,file,x.id,revisionOf(b))).toThrow();expect(fs.readFileSync(file,'utf8')).toBe(b);}));
});
