import {describe,it,expect} from 'vitest';
import {hazardHints} from '../src/lib/hazardHints';
import {parseConstructionYear} from '../src/modules/HazardWarning';
const names=(year:number|null)=>hazardHints(year).map(h=>h.name);
describe('QG-GIS hazard screening',()=>{
it('warns for historical and postwar buildings',()=>{
expect(names(1935)).toContain('Blei');
expect(names(1935)).toContain('Asbest');
expect(names(1975)).toContain('PCB');
expect(names(1975)).toContain('Asbest');
expect(names(1975)).toContain('Alte Mineralwolle (KMF)');
});
it('keeps 1993 construction-start uncertainty explicit',()=>{
expect(hazardHints(1993).find(h=>h.name==='Asbest')?.action).toContain('31.10.1993');
});
it('checks transition years for mineral wool',()=>{
for(const y of [1996,1998,2000])expect(names(y)).toContain('Alte Mineralwolle (KMF)');
});
it('never gives general clearance for newer buildings',()=>{
expect(names(2020)).toContain('Weitere material- und nutzungsbezogene Gefahrstoffe');
});
it('handles unknown or invalid years conservatively',()=>{
for(const y of [null,NaN,-1,1975.5,9999])expect(names(y)).toContain('Asbest');
for(const y of ['', 'abc','-1','1975.5','9999'])expect(parseConstructionYear(y)).toBeNull();
expect(parseConstructionYear('1975',true)).toBeNull();
expect(parseConstructionYear('1975')).toBe(1975);
});
});
