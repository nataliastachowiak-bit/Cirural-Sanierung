import {describe,it,expect} from 'vitest';
import {createDemoSeed} from '../data/demoSeed';
import {facadeProofGaps,withFacadeProofGate,FACADE_PROOFS} from './facadeProofGate';
import {evaluateMcdaScenarios} from '../engine/calculations';
import type {Scenario,TechnicalConstraint} from '../types/resourceloop';
const p=createDemoSeed().projects[0];
const component={...p.components[0],category:'FACADE_ELEMENT' as const};
const base:Scenario={...p.scenarios[0],overallTechnicalStatus:'PASSED',technicalConstraints:[]};
const confirmed:TechnicalConstraint[]=FACADE_PROOFS.map(g=>({id:g.key,domain:g.domain,title:g.title,status:'PASSED',rationale:'synthetic test only',requiredEvidence:'fixture reference',verifiedByExpert:'synthetic reviewer',verifiedAt:'2026-12-07'}));
describe('GT-06 automatic facade proof detection',()=>{
 it('detects all three absent proof records without prefilled UNKNOWN',()=>expect(facadeProofGaps(component,base).map(g=>g.key)).toEqual(['structural','material','fire']));
 it('detects one missing record',()=>expect(facadeProofGaps(component,{...base,technicalConstraints:confirmed.slice(0,2)}).map(g=>g.key)).toEqual(['fire']));
 it('rejects positive statuses without documented expert evidence',()=>expect(facadeProofGaps(component,{...base,technicalConstraints:confirmed.map(c=>({...c,verifiedByExpert:undefined}))})).toHaveLength(3));
 it('does not accept conflicting duplicate evidence',()=>expect(facadeProofGaps(component,{...base,technicalConstraints:[...confirmed,{...confirmed[0],id:'conflict',status:'EXCLUDED'}]}).map(g=>g.key)).toEqual(['structural']));
 it('blocks ranking even when raw scenario claims PASSED',()=>{const s=withFacadeProofGate(component,base);expect(s.overallTechnicalStatus).toBe('EXPERT_REVIEW_REQUIRED');expect(s.technicalConstraints).toHaveLength(3);expect(evaluateMcdaScenarios([s,{...s,id:'second'}],p.mcdaWeights).canProduceFinalRanking).toBe(false);});
 it('preserves exclusions and is idempotent',()=>{const s=withFacadeProofGate(component,{...base,overallTechnicalStatus:'EXCLUDED'});expect(s.overallTechnicalStatus).toBe('EXCLUDED');expect(withFacadeProofGate(component,s)).toEqual(s);});
 it('does not invent gaps for other component types',()=>expect(facadeProofGaps({...component,category:'WINDOW'},base)).toEqual([]));
 it('recognizes documented checklist entries without granting approval',()=>{const s={...base,overallTechnicalStatus:'EXPERT_REVIEW_REQUIRED' as const,technicalConstraints:confirmed};expect(facadeProofGaps(component,s)).toEqual([]);expect(withFacadeProofGate(component,s).overallTechnicalStatus).toBe('EXPERT_REVIEW_REQUIRED');});
});
