export type PriceBasis='OFFER'|'PUBLIC_TARIFF'|'LICENSED_REFERENCE'|'ASSUMPTION'|'INDEXED_ESTIMATE';
export type IndexInputs={basePrice:string;baseIndex:string;targetIndex:string;series:string;basePeriod:string;targetPeriod:string;regionFactor:string;regionalSource:string;source:string};
export type FinanceInputs={vat:string;reserve:string;reserveBasis:string;discount:string;horizon:string;maintenance:string;energyBefore:string;energyAfter:string;tariff:string;energyBasis:string;maintenanceBasis:string;residual:string;residualBasis:string;incrementalInvestment:string;incrementalBasis:string};
export const emptyFinance:FinanceInputs={vat:'19',reserve:'',reserveBasis:'',discount:'',horizon:'',maintenance:'',energyBefore:'',energyAfter:'',tariff:'',energyBasis:'',maintenanceBasis:'',residual:'',residualBasis:'',incrementalInvestment:'',incrementalBasis:''};
export function numberInput(s:string|undefined){if(typeof s!=='string'||!/^\d+(?:[.,]\d+)?$/.test(s.trim()))return null;const n=Number(s.replace(',','.'));return Number.isFinite(n)?n:null;}
export function validPriceDate(s:string){if(typeof s!=='string')return false;const d=Date.parse(s+'T00:00:00Z');return /^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(d)&&new Date(d).toISOString().slice(0,10)===s&&d<=Date.now();}
export function safeCents(value:number):number|null{const cents=Math.round(value*100);return Number.isFinite(value)&&Number.isSafeInteger(cents)?cents/100:null;}
const has=(...s:string[])=>s.every(x=>typeof x==='string'&&x.trim().length>0);
export function indexedPrice(x:IndexInputs){const p=numberInput(x.basePrice),a=numberInput(x.baseIndex),b=numberInput(x.targetIndex),r=numberInput(x.regionFactor);
 if(p===null||a===null||a<=0||b===null||b<=0||r===null||r<=0||!has(x.series,x.basePeriod,x.targetPeriod,x.source,x.regionalSource))return null;
 const n=p*b/a*r;return safeCents(n);}
export function finance(capex:number|null,x:FinanceInputs){
 const v=numberInput(x.vat),reserve=numberInput(x.reserve),d=numberInput(x.discount),n=numberInput(x.horizon),m=numberInput(x.maintenance),before=numberInput(x.energyBefore),after=numberInput(x.energyAfter),tariff=numberInput(x.tariff),residual=numberInput(x.residual),increment=numberInput(x.incrementalInvestment);
 const round=safeCents;
 const base=capex!==null&&capex>=0?safeCents(capex):null;
 const contingency=base!==null&&reserve!==null&&reserve<=100&&has(x.reserveBasis)?round(base*reserve/100):null;
 const fundedNet=base!==null&&contingency!==null?round(base+contingency):null;
 const fundedGross=fundedNet!==null&&v!==null&&v<=100?round(fundedNet*(1+v/100)):null;
 const energyReady=before!==null&&after!==null&&tariff!==null&&has(x.energyBasis);
 const savingsKwh=energyReady?round(before!-after!):null;
 const savingsEur=energyReady?round((before!-after!)*tariff!):null;
 const annualEnergy=energyReady?round(after!*tariff!):null;
 let lcc:number|null=null;
 if(fundedNet!==null&&annualEnergy!==null&&m!==null&&has(x.maintenanceBasis)&&residual!==null&&has(x.residualBasis)&&d!==null&&d<=100&&n!==null&&Number.isInteger(n)&&n>=1&&n<=100){
  const r=d/100;let pv=0;for(let i=1;i<=n;i++)pv+=(m+annualEnergy)/Math.pow(1+r,i);
  lcc=round(fundedNet+pv-residual/Math.pow(1+r,n));
 }
 const payback=increment!==null&&has(x.incrementalBasis)&&savingsEur!==null&&savingsEur>0?round(increment/savingsEur):null;
 return {contingency,fundedNet,fundedGross,savingsKwh,savingsEur,annualEnergy,lcc,payback};
}
export function lineRange(total:number,uncertainty:number|undefined){if(safeCents(total)===null||total<0||uncertainty===undefined||!Number.isFinite(uncertainty)||uncertainty<0||uncertainty>100)return null;const low=safeCents(total*(1-uncertainty/100)),high=safeCents(total*(1+uncertainty/100));return low===null||high===null?null:{low,high};}
export function genesisCsvValid(s:string,table:string){return s.length<=2000000&&!/^\s*[<{[]/.test(s)&&s.includes(table)&&s.includes(';')&&s.split(/\r?\n/).length>=4;}
