export type AddressInput={street:string;houseNumber:string;postalCode:string;city:string;country:string};
export type GeoMatch={displayName:string;lat:number;lon:number;state?:string|null;precision?:'ADDRESS'|'APPROXIMATE'};
export type OsmElement={tags?:Record<string,string>;type:string;id:number;center?:{lat:number;lon:number}};
const norm=(s:string|undefined|null)=>String(s??'').normalize('NFKC').trim().toLowerCase().replace(/\s+/g,' ');
export function addressKey(a:AddressInput){return [a.street,a.houseNumber,a.postalCode,a.city,a.country].map(norm).join('|');}
export function validCoordinates(lat:unknown,lon:unknown){return typeof lat==='number'&&typeof lon==='number'&&Number.isFinite(lat)&&Number.isFinite(lon)&&Math.abs(lat)<=90&&Math.abs(lon)<=180;}
export function parseCoordinate(s:string){if(!s.trim())return null;const n=Number(s.replace(',','.'));return Number.isFinite(n)?n:null;}
export function positiveNumber(s:string,integer=false){if(!s.trim())return null;const n=Number(s.replace(',','.'));return Number.isFinite(n)&&n>0&&(!integer||Number.isInteger(n))?n:null;}
export function validYear(s:string){const n=positiveNumber(s,true);return n!==null&&n>=1500&&n<=new Date().getFullYear()?n:null;}
export function normalizeMatches(items:unknown,a:AddressInput):GeoMatch[]{
 if(!Array.isArray(items))return [];
 return items.flatMap(m=>{
  if(!m||typeof m.display_name!=='string'||(typeof m.lat!=='string'&&typeof m.lat!=='number')||(typeof m.lon!=='string'&&typeof m.lon!=='number')||String(m.lat).trim()===''||String(m.lon).trim()==='')return [];
  const lat=Number(m.lat),lon=Number(m.lon);if(!validCoordinates(lat,lon))return [];
  const ad=m.address??{};
  const road=ad.road??ad.pedestrian??ad.residential??ad.footway;
  const locality=[ad.city,ad.town,ad.village,ad.municipality].some(x=>norm(x)===norm(a.city));
  const exact=!!norm(a.houseNumber)&&norm(ad.house_number)===norm(a.houseNumber)&&norm(road)===norm(a.street)&&locality&&(!norm(a.postalCode)||norm(ad.postcode)===norm(a.postalCode));
  return [{displayName:m.display_name,lat,lon,state:typeof ad.state==='string'?ad.state:null,precision:exact?'ADDRESS':'APPROXIMATE'} as GeoMatch];
 }).slice(0,5);
}
export function selectAddressBuilding(elements:OsmElement[],a:Pick<AddressInput,'street'|'houseNumber'|'postalCode'>){
 if(!norm(a.street)||!norm(a.houseNumber))return undefined;
 const hits=elements.filter(e=>e.tags?.building&&norm(e.tags['addr:street'])===norm(a.street)&&norm(e.tags['addr:housenumber'])===norm(a.houseNumber)&&(!norm(a.postalCode)||!e.tags['addr:postcode']||norm(e.tags['addr:postcode'])===norm(a.postalCode)));
 return hits.length===1?hits[0]:undefined;
}
export function isNrw(region:string|undefined|null){return ['nordrhein-westfalen','north rhine-westphalia','nrw'].includes(norm(region));}
