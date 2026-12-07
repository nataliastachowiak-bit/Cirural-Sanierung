import {describe,it,expect} from 'vitest';
import {createDemoSeed} from '../data/demoSeed';
import {validateWorkspace} from './workspaceValidation';
describe('QA-09 workspace validation',()=>{
 it('accepts the existing demo seed',()=>expect(validateWorkspace(createDemoSeed())).toBe(true));
 it('rejects malformed or incomplete workspaces',()=>{for(const v of [null,{}, {projects:[]},{projects:[{}]}])expect(validateWorkspace(v)).toBe(false);});
 it('rejects duplicate project ids',()=>{const s=createDemoSeed();s.projects.push(s.projects[0]);expect(validateWorkspace(s)).toBe(false);});
 it('rejects foreign building ownership',()=>{const s=createDemoSeed();s.projects[0].buildings[0].projectId='foreign';expect(validateWorkspace(s)).toBe(false);});
 it('rejects orphaned components',()=>{const s=createDemoSeed();s.projects[0].components[0].buildingId='missing';expect(validateWorkspace(s)).toBe(false);});
 it('rejects orphaned scenarios',()=>{const s=createDemoSeed();s.projects[0].scenarios[0].componentId='missing';expect(validateWorkspace(s)).toBe(false);});
 it('rejects missing required nested arrays',()=>{const s=createDemoSeed();const p=s.projects[0];expect(validateWorkspace({...s,projects:[{...p,scenarios:null}]})).toBe(false);});
});
