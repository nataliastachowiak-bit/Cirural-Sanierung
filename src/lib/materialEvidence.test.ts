import {describe,it,expect} from 'vitest';
import {createMaterialEvidence} from './materialEvidence';
import {screenPollutants,historicalScreening} from './pollutantRegister';
import {createDemoSeed} from '../data/demoSeed';
import {calculateComponentQuantities} from '../engine/calculations';
const base={kind:'LAB' as const,parameter:'Test',result:'1',unit:'mg/kg',sourceRef:'Test report',sampleRef:'Sample'};
const record=(p:Partial<Parameters<typeof createMaterialEvidence>[0]>={})=>createMaterialEvidence({...base,...p},'test','2026-12-06');
const comp=createDemoSeed().projects[0].components[0];
describe('QA-05 material evidence',()=>{
 it('requires source and sample',()=>{expect(record({sourceRef:''})).toBeNull();expect(record({sampleRef:''})).toBeNull();});
 it('never promotes entered evidence to verified',()=>expect(record()?.status).toBe('USER_PROVIDED'));
 it('validates waste code format',()=>{expect(record({kind:'WASTE',result:'17 06 05*'})).not.toBeNull();expect(record({kind:'WASTE',result:'invalid'})).toBeNull();});
 it('requires EPD module, value and unit',()=>{expect(record({kind:'EPD',parameter:'GWP A1-A3',unit:'kg CO2e/kg'})).not.toBeNull();expect(record({kind:'EPD',parameter:'GWP',unit:''})).toBeNull();expect(record({kind:'EPD',parameter:'GWP A1',result:'Infinity'})).toBeNull();});
 it('keeps pollutant findings unknown',()=>expect(screenPollutants(comp).every(p=>p.finding==='UNKNOWN')).toBe(true));
 it('does not clear pollutant risk from installation year',()=>expect(historicalScreening('asbestos',2000)).toContain('Keine Freigabe'));
 it('does not compute GWP without boundary or from AI hypothesis',()=>{const layer=comp.layers[0];for(const patch of [{gwpBoundary:undefined,gwpStatus:'SOURCE_DATA' as const},{gwpBoundary:'A1-A3',gwpStatus:'AI_HYPOTHESIS' as const}]){const result=calculateComponentQuantities({...comp,layers:[{...layer,gwpFactorKgCo2ePerKg:1,...patch}]});expect(result.layerResults[0].gwpTotalKgCo2e).toBeNull();}});
});
