import {describe,it,expect} from 'vitest';
import {scannerChecks,addComponentCheckCost} from './scannerChecks';
import {createDemoSeed} from '../data/demoSeed';
import {calculateScenarioCosts} from '../engine/calculations';
const project=createDemoSeed().projects[0];
const scenario=project.scenarios[0];
const original=project.components.find(c=>c.id===scenario.componentId)!;
const check='Laborprüfung erforderlich';
const component={...original,openInspectionRequirements:[check]};
describe('QA-04 scanner inspection linkage',()=>{
 it('suggests checks for pollutant and corrosion hints without findings',()=>{const result=scannerChecks({materialHints:['Asbestverdacht'],visibleDamages:['Korrosion'],uncertainties:[],requiredFollowUpQuestions:[]});expect(result.some(x=>x.includes('Laboranalyse'))).toBe(true);expect(result.some(x=>x.includes('Korrosionszustand'))).toBe(true);});
 it('leaves absent observations empty',()=>expect(scannerChecks({materialHints:[],visibleDamages:[],uncertainties:[],requiredFollowUpQuestions:[]})).toEqual([]));
 it('adds an unknown cost and blocks total',()=>{const next=addComponentCheckCost(scenario,component,check);expect(next.costItems.at(-1)?.unitPriceNetEur).toBeNull();expect(calculateScenarioCosts(next).totalNetEur).toBeNull();expect(next.requiredTests).toContain(check);});
 it('prevents duplicates',()=>{const next=addComponentCheckCost(scenario,component,check);expect(addComponentCheckCost(next,component,check)).toBe(next);});
 it('rejects foreign components and unknown checks',()=>{expect(addComponentCheckCost(scenario,{...component,id:'foreign'},check)).toBe(scenario);expect(addComponentCheckCost(scenario,component,'foreign check')).toBe(scenario);});
});
