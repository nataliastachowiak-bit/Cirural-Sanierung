import type {Component,Scenario} from '../types/resourceloop';
import {calculateScenarioCosts} from './calculations';
import {estimateRows,type PriceRow,BUILDING_OPTIONS} from './renovation';
import {numberInput,validPriceDate,safeCents} from './economics';
export const DOMAINS=['Standsicherheit / Baugrund','Brandschutz','Schadstoffe / Abfallrecht','Energetik','Genehmigung / Planungsrecht','Standortgefahren / Nutzung'] as const;
export const METRICS=['lcc','co2','energy','preserved','waste'] as const;
export type Metric=typeof METRICS[number];
export type Gate={status:'UNKNOWN'|'PASSED'|'EXCLUDED';source:string;reviewer:string;date:string};
export type Common={area:string;use:string;scope:string;priceDate:string;horizon:string;discount:string;stock:string;stockSource:string;energyBoundary:string;carbonBoundary:string;weights:Record<Metric,string>};
export type EnergyRow={id:string;carrier:string;kwh:string;tariff:string;factor:string;source:string};
export type EventRow={id:string;year:string;cost:string;co2:string;source:string};
export type Variant={selections:Record<string,string>;gates:Record<string,Gate>;coverage:string;reserve:string;reserveSource:string;maintenance:string;maintenanceSource:string;residual:string;residualSource:string;life:string;lifeSource:string;events:EventRow[];eventsBasis:string;energy:EnergyRow[];energySource:string;carbon:string;carbonSource:string;preserved:string;reuse:string;recycle:string;recovery:string;disposal:string;newMaterial:string;flowSource:string;reviewFingerprint:string};
export const emptyGate:Gate={status:'UNKNOWN',source:'',reviewer:'',date:''};
export const defaultCommon:Common={area:'',use:'',scope:'',priceDate:'',horizon:'',discount:'',stock:'',stockSource:'',energyBoundary:'',carbonBoundary:'',weights:{lcc:'30',co2:'25',energy:'15',preserved:'15',waste:'15'}};
export const newEnergy=():EnergyRow=>({id:'',carrier:'',kwh:'',tariff:'',factor:'',source:''});
export const newEvent=():EventRow=>({id:'',year:'',cost:'',co2:'',source:''});
export const emptyVariant=():Variant=>({selections:{},gates:Object.fromEntries(DOMAINS.map(d=>[d,{...emptyGate}])),coverage:'',reserve:'',reserveSource:'',maintenance:'',maintenanceSource:'',residual:'',residualSource:'',life:'',lifeSource:'',events:[],eventsBasis:'',energy:[],energySource:'',carbon:'',carbonSource:'',preserved:'',reuse:'',recycle:'',recovery:'',disposal:'',newMaterial:'',flowSource:'',reviewFingerprint:''});
const has=(...x:string[])=>x.every(s=>typeof s==='string'&&s.trim().length>0);
const num=numberInput;
const positive=(s:string)=>{const v=num(s);return v!==null&&v>0?v:null;};
const signed=(s:string)=>{if(!/^-?\d+(?:[.,]\d+)?$/.test(s.trim()))return null;const n=Number(s.replace(',','.'));return Number.isFinite(n)?n:null;};
const round=safeCents;
export function fingerprint(common:Common,v:Variant,components:Component[],scenarios:Scenario[],extras:PriceRow[]){
 // Review must be renewed after any relevant change; weights do not change the technical evidence.
 const {weights,...basis}=common;const {reviewFingerprint,...inputs}=v;
 return JSON.stringify([basis,inputs,components.map(c=>[c.id,c.version,c.updatedAt]),scenarios.filter(s=>Object.values(v.selections).includes(s.id)).map(s=>[s.id,s.updatedAt,s.costItems,s.technicalConstraints,s.overallTechnicalStatus]),extras]);
}
export function aggregateCosts(components:Component[],scenarios:Scenario[],v:Variant,extras:PriceRow[],isDemo:boolean){
 let known=0,knownOk=true,low=0,high=0,rangeOk=true,excluded=false;const issues:string[]=[];
 const included:{componentId:string;scenarioId:string;name:string;cost:number|null}[]=[];
 const seen=new Set<string>();
 for(const c of components){
  if(seen.has(c.id)){issues.push('Doppelte Bauteil-ID '+c.id);continue;}seen.add(c.id);
  const s=scenarios.find(s=>s.id===v.selections[c.id]&&s.componentId===c.id&&s.projectId===c.projectId);
  if(!s){issues.push(c.name+': Szenario fehlt');continue;}
  if(!isDemo&&s.isDemoAssumption){issues.push(c.name+': DEMO-Szenario in REAL ausgeschlossen');continue;}
  if(s.overallTechnicalStatus==='EXCLUDED'||s.technicalConstraints.some(t=>t.status==='EXCLUDED'))excluded=true;
  if(s.overallTechnicalStatus!=='PASSED'||!s.technicalConstraints.length||s.technicalConstraints.some(t=>t.status!=='PASSED'||!has(t.verifiedByExpert??'',t.verifiedAt??'',t.rationale))||s.requiredTests.length)issues.push(c.name+': technische Bauteilprüfung offen');
  const sum=calculateScenarioCosts(s);included.push({componentId:c.id,scenarioId:s.id,name:c.name,cost:sum.totalNetEur});if(sum.knownNetSumEur===null)knownOk=false;else known+=sum.knownNetSumEur;
  if(!sum.isComplete)issues.push(c.name+': Kosten unvollständig');
  if(sum.sensitivityRangeEur.lowNetEur===null||sum.sensitivityRangeEur.highNetEur===null)rangeOk=false;else{low+=sum.sensitivityRangeEur.lowNetEur;high+=sum.sensitivityRangeEur.highNetEur;}
 }
 if(!components.length)issues.push('Keine Bauteile erfasst');
 if(Object.keys(v.selections).some(k=>!seen.has(k)&&v.selections[k]))issues.push('Veraltete Bauteilzuordnung');
 if(!has(v.coverage))issues.push('Vollständiger Umfang und überschneidungsfreie Restkosten nicht dokumentiert');
 if(extras.length){const sum=estimateRows(extras);if(sum.knownNetSumEur===null)knownOk=false;else known+=sum.knownNetSumEur;if(!sum.isComplete)issues.push('Gebäude-Restkosten unvollständig');if(sum.sensitivityRangeEur.lowNetEur===null||sum.sensitivityRangeEur.highNetEur===null)rangeOk=false;else{low+=sum.sensitivityRangeEur.lowNetEur;high+=sum.sensitivityRangeEur.highNetEur;}}
 // Technical constraints are separate from mathematical completeness.
 const knownTotal=knownOk?round(known):null;
 if(knownTotal===null)issues.push('Gebäude-Kostensumme außerhalb des sicheren Rechenbereichs oder UNKNOWN');
 const costIssues=issues.filter(x=>!x.endsWith('technische Bauteilprüfung offen'));
 const complete=!costIssues.length&&knownTotal!==null;
 const lo=rangeOk?round(low):null,hi=rangeOk?round(high):null;
 return {known:knownTotal,capex:complete?knownTotal:null,low:complete&&lo!==null&&hi!==null?lo:null,high:complete&&lo!==null&&hi!==null?hi:null,issues,excluded,included};
}
export function evaluateVariant(common:Common,v:Variant,components:Component[],scenarios:Scenario[],extras:PriceRow[],isDemo:boolean,index:number){
 const costs=aggregateCosts(components,scenarios,v,extras,isDemo),issues=[...costs.issues];
 const n=num(common.horizon),d=num(common.discount),area=positive(common.area),stock=positive(common.stock);
 const basisOk=area!==null&&stock!==null&&n!==null&&Number.isInteger(n)&&n>=1&&n<=100&&d!==null&&d<=100&&validPriceDate(common.priceDate)&&has(common.use,common.scope,common.stockSource,common.energyBoundary,common.carbonBoundary);
 if(!basisOk)issues.push('Gemeinsame Vergleichsgrundlage unvollständig');
 let excluded=costs.excluded;
 for(const domain of DOMAINS){const g=v.gates[domain]??emptyGate;if(g.status==='EXCLUDED')excluded=true;if(g.status!=='PASSED'||!has(g.source,g.reviewer)||!validPriceDate(g.date))issues.push(domain+': Nachweis/Freigabe offen');}
 const reviewCurrent=v.reviewFingerprint===fingerprint(common,v,components,scenarios,extras);
 if(!reviewCurrent)issues.push('Aktuelle Datenbasis nicht ausdrücklich geprüft');
 const reserve=num(v.reserve),maintenance=num(v.maintenance),residual=num(v.residual),life=positive(v.life);
 const funded=costs.capex!==null&&reserve!==null&&reserve<=100&&has(v.reserveSource)?round(costs.capex*(1+reserve/100)):null;
 const energyValid=v.energy.length>0&&has(v.energySource)&&new Set(v.energy.map(e=>e.carrier.trim().toLowerCase())).size===v.energy.length&&v.energy.every(e=>has(e.carrier,e.source)&&num(e.kwh)!==null&&num(e.tariff)!==null&&num(e.factor)!==null);
 const energy=energyValid?round(v.energy.reduce((s,e)=>s+num(e.kwh)!,0)):null;
 const energyCost=energyValid?round(v.energy.reduce((s,e)=>s+num(e.kwh)!*num(e.tariff)!,0)):null;
 const energyCarbon=energyValid?round(v.energy.reduce((s,e)=>s+num(e.kwh)!*num(e.factor)!,0)):null;
 const eventsValid=n!==null&&has(v.eventsBasis)&&new Set(v.events.map(e=>e.id)).size===v.events.length&&v.events.every(e=>{const y=num(e.year);return y!==null&&Number.isInteger(y)&&y>=1&&y<=n&&num(e.cost)!==null&&signed(e.co2)!==null&&has(e.source);});
 const lifeOk=life!==null&&has(v.lifeSource)&&n!==null&&(life>=n||(eventsValid&&v.events.some(e=>num(e.year)!<=life)));
 if(!lifeOk)issues.push('Nutzungsdauer / Ersatzmaßnahmen für Horizont nicht belegt');
 if(!eventsValid)issues.push('Ersatz- und End-of-life-Ereignisse unvollständig');
 let lcc:number|null=null;
 if(basisOk&&funded!==null&&maintenance!==null&&residual!==null&&has(v.maintenanceSource,v.residualSource)&&energyCost!==null&&lifeOk&&eventsValid){const r=1+d!/100;let total=funded-residual/Math.pow(r,n!);for(let y=1;y<=n!;y++)total+=(maintenance+energyCost)/Math.pow(r,y);for(const e of v.events)total+=num(e.cost)!/Math.pow(r,num(e.year)!);lcc=round(total);}
 const initialCarbon=signed(v.carbon);
 const co2=basisOk&&energyCarbon!==null&&initialCarbon!==null&&has(v.carbonSource)&&eventsValid&&lifeOk?round(initialCarbon+energyCarbon*n!+v.events.reduce((s,e)=>s+signed(e.co2)!,0)):null;
 const flows=[v.preserved,v.reuse,v.recycle,v.recovery,v.disposal].map(num),newMaterial=num(v.newMaterial);
 const balanced=stock!==null&&flows.every(x=>x!==null)&&newMaterial!==null&&has(v.flowSource)&&Math.abs(flows.reduce<number>((s,x)=>s+x!,0)-stock)<=0.01;
 const strategyOk=balanced&&(index===3?flows[0]===0:index===2?flows[0]!>0&&flows[0]!<stock!:index===0?flows[0]!>0:true);
 const preserved=strategyOk?flows[0]:null,waste=strategyOk?round(flows[2]!+flows[3]!+flows[4]!):null;
 if(!strategyOk)issues.push('Materialbilanz / Variantenabgrenzung nicht konsistent');
 const metrics:Record<Metric,number|null>={lcc,co2,energy,preserved,waste};
 for(const k of METRICS)if(metrics[k]===null)issues.push(k+': UNKNOWN');
 if(funded===null)issues.push('Investition inkl. Reserve UNKNOWN');
 return {name:BUILDING_OPTIONS[index],costs,funded,lcc,co2,energy,energyCost,energyCarbon,life,preserved,waste,newMaterial:strategyOk?newMaterial:null,flows:strategyOk?flows:null,metrics,issues:[...new Set(issues)],excluded,eligible:!excluded&&!issues.length};
}
export type VariantResult=ReturnType<typeof evaluateVariant>;
export function rankVariants(results:VariantResult[],weights:Common['weights']){
 const w=METRICS.map(k=>num(weights[k])),total=w.reduce<number>((s,x)=>s+(x??0),0);
 const ready=results.length===4&&new Set(results.map(r=>r.name)).size===4&&w.every(x=>x!==null&&Number.isFinite(x)&&x>=0)&&Number.isFinite(total)&&total>0&&results.every(r=>r.excluded||(r.eligible&&METRICS.every(k=>r.metrics[k]!==null&&Number.isFinite(r.metrics[k]))));
 const eligible=results.filter(r=>r.eligible&&!r.excluded);
 if(!ready||eligible.length<2)return {ready:false,rows:[],winner:null,reason:eligible.length<2?'Mindestens zwei nachweislich geeignete Alternativen erforderlich.':'Offene Nachweise oder ungültige Gewichte blockieren die Rangfolge.'};
 const rows=eligible.map(r=>{const contributions=Object.fromEntries(METRICS.map((k,i)=>{const vals=eligible.map(v=>v.metrics[k]!);const min=Math.min(...vals),max=Math.max(...vals);const norm=max===min?1:k==='preserved'?(r.metrics[k]!-min)/(max-min):(max-r.metrics[k]!)/(max-min);return [k,norm*w[i]!/total*100];})) as Record<Metric,number>;return {name:r.name,score:Object.values(contributions).reduce((a,b)=>a+b,0),contributions};}).sort((a,b)=>b.score-a.score);
 const tie=Math.abs(rows[0].score-rows[1].score)<0.000001;
 return {ready:true,rows,winner:tie?null:rows[0].name,reason:tie?'Gleichstand: keine eindeutige Empfehlung.':'Relativer gewichteter Nutzwert; keine Bau- oder Abrissfreigabe.'};
}
