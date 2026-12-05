import {describe,it,expect} from 'vitest';
import {createDemoSeed} from '../data/demoSeed';
import {DOMAINS,defaultCommon,emptyVariant,aggregateCosts,evaluateVariant,rankVariants,fingerprint,type Common,type Variant,type VariantResult} from './buildingDecision';
const p=createDemoSeed().projects[0],c=p.components[0],s={...p.scenarios.find(x=>x.componentId===c.id&&x.strategyCode==='R1_KEEP')!,overallTechnicalStatus:'PASSED' as const,requiredTests:[],technicalConstraints:[{id:'t',domain:'STRUCTURAL' as const,title:'fixture',status:'PASSED' as const,rationale:'fixture',verifiedByExpert:'fixture',verifiedAt:'2026-01-01'}]};
const common:Common={...defaultCommon,area:'100',use:'fixture',scope:'fixture',priceDate:'2026-01-01',horizon:'10',discount:'0',stock:'1000',stockSource:'fixture',energyBoundary:'fixture',carbonBoundary:'fixture'};
function variant():Variant{return {...emptyVariant(),selections:{[c.id]:s.id},gates:Object.fromEntries(DOMAINS.map(d=>[d,{status:'PASSED',source:'fixture',reviewer:'fixture',date:'2026-01-01'}])),coverage:'fixture no overlaps',reserve:'10',reserveSource:'fixture',maintenance:'100',maintenanceSource:'fixture',residual:'0',residualSource:'fixture',life:'20',lifeSource:'fixture',eventsBasis:'fixture no replacements/end cost',energy:[{id:'e',carrier:'electricity',kwh:'1000',tariff:'0.2',factor:'0.4',source:'fixture'}],energySource:'fixture',carbon:'500',carbonSource:'fixture',preserved:'600',reuse:'100',recycle:'200',recovery:'0',disposal:'100',newMaterial:'50',flowSource:'fixture'};}
function evalV(v:Variant,index=0){v={...v,reviewFingerprint:fingerprint(common,v,[c],[s],[])};return evaluateVariant(common,v,[c],[s],[],true,index);}
describe('QA07 building decision',()=>{
 it('aggregates selected component once and rejects missing or duplicate IDs',()=>{expect(aggregateCosts([c],[s],variant(),[],true).capex).toBeGreaterThan(0);expect(aggregateCosts([c,c],[s],variant(),[],true).capex).toBeNull();expect(aggregateCosts([c],[s],emptyVariant(),[],true).capex).toBeNull();});
 it('prevents wrong component and DEMO mixing into REAL',()=>{expect(aggregateCosts([c],[{...s,componentId:'other'}],variant(),[],true).capex).toBeNull();expect(aggregateCosts([c],[{...s,isDemoAssumption:true}],variant(),[],false).capex).toBeNull();});
 it('calculates multi-energy LCC and CO2 without double counting events',()=>{const v=variant();v.events=[{id:'r',year:'5',cost:'1000',co2:'50',source:'fixture'}];const r=evalV(v);expect(r.lcc).toBeCloseTo(r.funded!+4000);expect(r.co2).toBe(4550);expect(r.waste).toBe(300);});
 it('rejects unbalanced stock and preserved mass for full demolition',()=>{expect(evalV({...variant(),recycle:'201'}).waste).toBeNull();expect(evalV(variant(),3).preserved).toBeNull();});
 it('requires energy factors, lifespan replacement plan and valid horizon',()=>{const v=variant();expect(evalV({...v,energy:[{...v.energy[0],factor:''}]}).co2).toBeNull();expect(evalV({...v,life:'3'}).lcc).toBeNull();expect(evaluateVariant({...common,horizon:'101'},v,[c],[s],[],true,0).lcc).toBeNull();});
 it('invalidates reviewed evidence after data changes',()=>{const v=variant();v.reviewFingerprint=fingerprint(common,v,[c],[s],[]);expect(evaluateVariant(common,{...v,carbon:'501'},[c],[s],[],true,0).eligible).toBe(false);});
 it('keeps explicit technical exclusions regardless of price',()=>{const v=variant();v.gates[DOMAINS[0]].status='EXCLUDED';expect(evalV(v).excluded).toBe(true);expect(aggregateCosts([c],[{...s,overallTechnicalStatus:'EXCLUDED'}],v,[],true).excluded).toBe(true);});
 it('blocks ranking with open alternatives, invalid weights and fewer than two eligible',()=>{
 const r=evalV(variant());const good={...r,eligible:true,excluded:false};
 const b={...good,name:'Komplettsanierung' as const},c={...good,name:'Teilrückbau / Sanierung' as const},d={...good,name:'Rückbau / Neubau' as const};
 expect(rankVariants([good,b,{...c,eligible:false},d],common.weights).ready).toBe(false);
 expect(rankVariants([good,b,c,d],{...common.weights,lcc:'-1'}).ready).toBe(false);
 expect(rankVariants([good,...[b,c,d].map(x=>({...x,eligible:false,excluded:true}))],common.weights).ready).toBe(false);
 });
 it('ranks eligible alternatives with transparent contributions and handles ties',()=>{
 const r=evalV(variant());const good={...r,eligible:true,excluded:false,metrics:{lcc:100,co2:100,energy:100,preserved:100,waste:100}};
 const worse={...good,name:'Komplettsanierung' as const,metrics:{...good.metrics,lcc:200}};
 const c={...good,name:'Teilrückbau / Sanierung' as const,eligible:false,excluded:true},d={...c,name:'Rückbau / Neubau' as const};
 const rank=rankVariants([good,worse,c,d],common.weights);expect(rank.ready).toBe(true);expect(rank.winner).toBe(good.name);expect(rank.rows[0].score).toBeCloseTo(100);
 const tie=rankVariants([good,{...good,name:'Komplettsanierung'},c,d],common.weights);expect(tie.ready).toBe(true);expect(tie.winner).toBeNull();
 });
 it('rejects duplicate variants, including duplicate excluded alternatives',()=>{
 const a={...evalV(variant()),eligible:true,excluded:false},b={...a,name:'Komplettsanierung' as const},c={...a,name:'Teilrückbau / Sanierung' as const,eligible:false,excluded:true};
 expect(rankVariants([a,b,c,c],common.weights).ready).toBe(false);
 });
 it('blocks nonfinite metrics and nonfinite or zero weights',()=>{
 const a={...evalV(variant()),eligible:true,excluded:false},b={...a,name:'Komplettsanierung' as const},c={...a,name:'Teilrückbau / Sanierung' as const},d={...a,name:'Rückbau / Neubau' as const};
 for(const value of [null,NaN,Infinity,-Infinity])expect(rankVariants([a,b,c,{...d,metrics:{...d.metrics,lcc:value}}],common.weights).ready).toBe(false);
 for(const lcc of ['Infinity','NaN','9'.repeat(310)])expect(rankVariants([a,b,c,d],{...common.weights,lcc}).ready).toBe(false);
 expect(rankVariants([a,b,c,d],{lcc:'0',co2:'0',energy:'0',preserved:'0',waste:'0'}).ready).toBe(false);
 });
 it('never ranks an explicitly excluded alternative even with an inconsistent eligible flag',()=>{
 const a={...evalV(variant()),eligible:true,excluded:false},b={...a,name:'Komplettsanierung' as const},c={...a,name:'Teilrückbau / Sanierung' as const,excluded:true,metrics:{...a.metrics,lcc:0}},d={...a,name:'Rückbau / Neubau' as const,excluded:true,eligible:false};
 const result=rankVariants([a,b,c,d],common.weights);expect(result.ready).toBe(true);expect(result.rows.map(row=>row.name)).toEqual([a.name,b.name]);
 });
});
