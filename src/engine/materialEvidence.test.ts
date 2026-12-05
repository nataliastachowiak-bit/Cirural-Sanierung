import {describe,it,expect} from 'vitest';
import {yearHint,labDocumented,wasteDocumented,validEpd,epdFactor,validPhysical,appendHazardCosts,circularDocumented,type HazardEvidence,type EpdEvidence} from './materialEvidence';
import {estimateRows} from './renovation';
const h:HazardEvidence={hazard:'asbestos',scope:'Testschicht',installationYear:null,yearSource:'',result:'NOT_DETECTED',report:'test report',lab:'test lab',date:'2026-01-01',method:'test method',finding:'test finding',limit:'',wasteCode:'17 06 05*',wasteBasis:'Test basis',reviewer:'test'};
const epd:EpdEvidence={datasetId:'synthetic',version:'1',source:'Test fixture',date:'2026-01-01',validUntil:'2099-01-01',productScope:'Test kg',standard:'A2',module:'A1-A3',indicator:'GWP-total',unit:'kg',factor:'-1.2',reviewer:'Test'};
describe('material and pollutant evidence gates',()=>{
 it('does not replace missing installation year with construction year',()=>{expect(yearHint('asbestos',null,'',1970)).toContain('Einbaujahr nicht belegt');expect(yearHint('asbestos',1993,'report',1970)).toContain('Stichtag');});
 it('distinguishes KMF transition from pre-1996',()=>{expect(yearHint('kmf',1995,'report',1980)).toContain('vor 1996');expect(yearHint('kmf',2000,'report',1980)).toContain('Übergangszeit');});
 it('requires a documented report and detection limit for a negative result',()=>{expect(labDocumented(h)).toBe(false);expect(labDocumented({...h,limit:'test limit'})).toBe(true);expect(labDocumented({...h,limit:'test',date:'2026-02-31'})).toBe(false);});
 it('does not infer waste classification from age or incomplete evidence',()=>{expect(wasteDocumented(h)).toBe(false);expect(wasteDocumented({...h,limit:'test',wasteCode:'17 06'})).toBe(false);expect(wasteDocumented({...h,limit:'test',reviewer:''})).toBe(false);});
 it('validates matching EPD metadata and keeps unknown factors unknown',()=>{expect(epdFactor(undefined)).toBeNull();expect(epdFactor(epd)).toBe(-1.2);expect(validEpd({...epd,indicator:'GWP'})).toBe(false);expect(validEpd({...epd,validUntil:'2020-01-01'})).toBe(false);expect(validEpd({...epd,factor:'NaN'})).toBe(false);});
 it('requires source and positive physical values',()=>{expect(validPhysical({composition:'',density:'-5',conductivity:'',source:'test',date:'2026-01-01'})).toBe(false);expect(validPhysical({composition:'test',density:'2700',conductivity:'',source:'test',date:'2026-01-01'})).toBe(true);});
 it('keeps test cost unknown and deduplicates selected hazard rows',()=>{const r=appendHazardCosts([],'pcb','component-1');expect(estimateRows(r).totalNetEur).toBeNull();expect(appendHazardCosts(r,'pcb','component-1')).toHaveLength(1);});
 it('requires external circular evidence, never automatic release',()=>{expect(circularDocumented(undefined)).toBe(false);expect(circularDocumented({route:'RECYCLE',separation:'test',condition:'test',acceptance:'',hazardReview:'test',reviewer:'test',date:'2026-01-01'})).toBe(false);});
});
