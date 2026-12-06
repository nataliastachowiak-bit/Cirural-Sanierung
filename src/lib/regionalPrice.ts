export interface PriceEvidence {
 kind:'QUOTE'|'REFERENCE'|'INDEX_ADJUSTED';
 region:string;
 sourceRef:string;
 priceDate:string;
 unit:string;
 basePrice:number;
 baseIndex:number|null;
 targetIndex:number|null;
 indexSeriesRef:string;
}
export function calculateDocumentedPrice(e:PriceEvidence):number|null{
 if(!['QUOTE','REFERENCE','INDEX_ADJUSTED'].includes(e.kind)||!e.region.trim()||!e.sourceRef.trim()||!e.unit.trim()||!/^\d{4}-\d{2}-\d{2}$/.test(e.priceDate)||!Number.isFinite(Date.parse(e.priceDate))||new Date(e.priceDate).toISOString().slice(0,10)!==e.priceDate||!Number.isFinite(e.basePrice)||e.basePrice<0)return null;
 let value=e.basePrice;
 if(e.kind==='INDEX_ADJUSTED'){
  if(!e.indexSeriesRef.trim()||e.baseIndex===null||e.targetIndex===null||!Number.isFinite(e.baseIndex)||!Number.isFinite(e.targetIndex)||e.baseIndex<=0||e.targetIndex<=0)return null;
  value=e.basePrice*(e.targetIndex/e.baseIndex);
 }
 return Number.isFinite(value)&&value<=1e9?Math.round(value*100)/100:null;
}
