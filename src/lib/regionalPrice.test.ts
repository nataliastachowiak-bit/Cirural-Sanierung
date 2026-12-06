import {describe,it,expect} from 'vitest';
import {calculateDocumentedPrice,type PriceEvidence} from './regionalPrice';
const base:PriceEvidence={kind:'QUOTE',region:'NRW',sourceRef:'Synthetic quote Q1',priceDate:'2026-12-01',unit:'Stk',basePrice:7000,baseIndex:null,targetIndex:null,indexSeriesRef:''};
describe('QA-06 documented price',()=>{
 it('uses a documented quote without an index',()=>expect(calculateDocumentedPrice(base)).toBe(7000));
 it('adjusts a comparable price by index ratio',()=>expect(calculateDocumentedPrice({...base,kind:'INDEX_ADJUSTED',baseIndex:120,targetIndex:135,indexSeriesRef:'Synthetic series, same base'})).toBe(7875));
 it('rejects missing provenance',()=>{for(const key of ['region','sourceRef','unit','priceDate'] as const)expect(calculateDocumentedPrice({...base,[key]:''})).toBeNull();});
 it('rejects impossible dates',()=>expect(calculateDocumentedPrice({...base,priceDate:'2026-02-30'})).toBeNull());
 it('rejects invalid or absent indices',()=>{for(const value of [0,-1,null,Infinity,NaN])expect(calculateDocumentedPrice({...base,kind:'INDEX_ADJUSTED',baseIndex:value,targetIndex:135,indexSeriesRef:'S'})).toBeNull();});
 it('requires an index series reference',()=>expect(calculateDocumentedPrice({...base,kind:'INDEX_ADJUSTED',baseIndex:120,targetIndex:135})).toBeNull());
 it('rejects negative and overflowing prices',()=>{for(const value of [-1,Infinity,1e10])expect(calculateDocumentedPrice({...base,basePrice:value})).toBeNull();});
});
