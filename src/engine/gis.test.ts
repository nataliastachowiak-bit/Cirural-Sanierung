import {describe,it,expect} from 'vitest';
import {validCoordinates,parseCoordinate,positiveNumber,validYear,addressKey,normalizeMatches,selectAddressBuilding,isNrw} from './gis';
const a={street:'Teststraße',houseNumber:'12',postalCode:'33602',city:'Bielefeld',country:'Deutschland'};
describe('GIS trust boundary',()=>{
 it('accepts zero coordinates but rejects missing and invalid values',()=>{expect(validCoordinates(0,0)).toBe(true);expect(validCoordinates(null,0)).toBe(false);expect(validCoordinates(91,0)).toBe(false);expect(validCoordinates(0,Infinity)).toBe(false);expect(parseCoordinate('')).toBeNull();});
 it('distinguishes address changes and normalizes whitespace',()=>{expect(addressKey({...a,street:'  TESTSTRASSE '})===addressKey(a)).toBe(false);expect(addressKey({...a,city:' bielefeld '})).toBe(addressKey(a));expect(addressKey({...a,houseNumber:'13'})).not.toBe(addressKey(a));});
 it('marks approximate and invalid search results',()=>{const rows=normalizeMatches([{lat:'52',lon:'8',display_name:'Test',address:{road:a.street,house_number:'12',postcode:a.postalCode,city:a.city,state:'Nordrhein-Westfalen'}},{lat:'52',lon:'8',display_name:'Town',address:{city:a.city}},{lat:'NaN',lon:'8',display_name:'Invalid'}],a);expect(rows.map(r=>r.precision)).toEqual(['ADDRESS','APPROXIMATE']);});
 it('never chooses the first or ambiguous nearby building',()=>{const near={id:1,type:'way',tags:{building:'yes','addr:street':a.street,'addr:housenumber':'14'}};const exact={id:2,type:'way',tags:{building:'yes','addr:street':a.street,'addr:housenumber':'12'}};expect(selectAddressBuilding([near],a)).toBeUndefined();expect(selectAddressBuilding([near,exact],a)?.id).toBe(2);expect(selectAddressBuilding([exact,{...exact,id:3}],a)).toBeUndefined();});
 it('rejects invalid building dimensions and years',()=>{expect(positiveNumber('-1')).toBeNull();expect(positiveNumber('2.5',true)).toBeNull();expect(validYear('2200')).toBeNull();expect(validYear('')).toBeNull();expect(validYear('1972')).toBe(1972);});
 it('limits ALKIS to NRW',()=>{expect(isNrw('Nordrhein-Westfalen')).toBe(true);expect(isNrw('Berlin')).toBe(false);expect(isNrw(undefined)).toBe(false);});
});
