import {describe,it,expect} from 'vitest';
import {createDemoSeed} from '../data/demoSeed';
import {localHost,localOrigin,validWorkspace,selectBuildingComponent,safeModel,externalAiAllowed} from './releaseSafety';
describe('QA09 release guards',()=>{
 it('permits only the local host and exact origin',()=>{expect(localHost('127.0.0.1:3000',3000)).toBe(true);expect(localHost('evil.test:3000',3000)).toBe(false);expect(localOrigin('https://evil.test','localhost:3000')).toBe(false);expect(localOrigin('http://localhost:3000','localhost:3000')).toBe(true);});
 it('requires explicit operator activation and per-call AI acknowledgement',()=>{expect(externalAiAllowed('false','acknowledged')).toBe(false);expect(externalAiAllowed('true',undefined)).toBe(false);expect(externalAiAllowed('true','acknowledged')).toBe(true);expect(safeModel(undefined)).toBeNull();expect(safeModel('gemini-test')).toBe('gemini-test');});
 it('accepts demo workspace but rejects malformed or cross-building component references',()=>{const s=createDemoSeed();expect(validWorkspace(s)).toBe(true);expect(validWorkspace({projects:[]})).toBe(false);s.projects[0].components[0].buildingId='missing';expect(validWorkspace(s)).toBe(false);});
 it('isolates component selection by building',()=>{const p=createDemoSeed().projects[0],c=p.components[0];expect(selectBuildingComponent(p,'missing',c.id)).toBeUndefined();expect(selectBuildingComponent(p,c.buildingId,c.id)?.id).toBe(c.id);});
});
