import { describe,it,expect } from 'vitest';
import { createDemoSeed } from '../data/demoSeed';
import { calculateScenarioCosts } from '../engine/calculations';
import { buildRiskRegister } from './environmentalRegister';
import { addEnvironmentalCheck,environmentalCheckCostId } from './environmentalCosts';
const project=createDemoSeed().projects[0];
const building={...project.buildings[0],...buildRiskRegister(project.buildings[0].id,[],[],false)};
const scenario=project.scenarios[0];
const risk=building.climateRisks[0];
describe('QA-03 environmental cost linkage',()=>{
 it('adds an unknown priced survey and blocks complete cost total',()=>{
 const next=addEnvironmentalCheck(scenario,building,risk);
 const item=next.costItems.find(c=>c.id===environmentalCheckCostId(building.id,risk.id));
 expect(item?.unitPriceNetEur).toBeNull();expect(item?.status).toBe('UNKNOWN');
 expect(calculateScenarioCosts(next).totalNetEur).toBeNull();
 expect(next.requiredTests).toContain(risk.recommendedExpertCheck);
 });
 it('prevents duplicate costs',()=>{const next=addEnvironmentalCheck(scenario,building,risk);expect(addEnvironmentalCheck(next,building,risk)).toBe(next);});
 it('rejects risks outside the building register',()=>expect(addEnvironmentalCheck(scenario,building,{...risk,id:'foreign-risk'})).toBe(scenario));
 it('does not mutate original scenario',()=>{const count=scenario.costItems.length;addEnvironmentalCheck(scenario,building,risk);expect(scenario.costItems.length).toBe(count);});
});
