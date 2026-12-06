import {describe,it,expect} from 'vitest';
import {createDemoSeed} from '../data/demoSeed';
import {evaluateSensitivity} from './mcdaSensitivity';
import type {Scenario,McdaWeights} from '../types/resourceloop';
const seed=createDemoSeed().projects[0].scenarios[0];
const a:Scenario={...seed,id:'a',overallTechnicalStatus:'PASSED',technicalConstraints:[],documentedDurationDays:10,durationSource:'synthetic',costItems:[{id:'p',category:'MATERIAL',label:'Synthetic',quantity:1,unit:'Stk',unitPriceNetEur:100,status:'SOURCE_DATA'}],environmentalImpact:{...seed.environmentalImpact,status:'SOURCE_DATA',ghgEmissionsKgCo2e:100,preservedMaterialKg:10,systemBoundary:'A1-A3',functionalEquivalenceNote:'same synthetic scope',serviceLifeYears:30}};
const b:Scenario={...a,id:'b',costItems:[{...a.costItems[0],unitPriceNetEur:200}],environmentalImpact:{...a.environmentalImpact,ghgEmissionsKgCo2e:10,preservedMaterialKg:100}};
const w:McdaWeights={technicalSuitability:10,economicViability:40,environmentalImpact:20,resourcePotential:10,timeEffort:10,dataQuality:10};
describe('QA-07 sensitivity',()=>{
 it('evaluates four profiles without mutating weights',()=>{const before={...w};expect(evaluateSensitivity([a,b],w).results).toHaveLength(4);expect(w).toEqual(before);});
 it('detects profile-dependent preference',()=>expect(evaluateSensitivity([a,b],w).stable).toBe(false));
 it('detects equal winner sets',()=>expect(evaluateSensitivity([a,{...a,id:'b'}],w).stable).toBe(true));
 it('never bypasses technical gates',()=>{const r=evaluateSensitivity([a,{...b,overallTechnicalStatus:'EXPERT_REVIEW_REQUIRED'}],w);expect(r.stable).toBeNull();expect(r.results.every(p=>!p.available&&p.winners.length===0)).toBe(true);});
});
