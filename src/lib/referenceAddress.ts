export type ReferenceAddress={street:string;houseNumber:string;postalCode:string;city:string};
const normalize=(s:string)=>s.normalize('NFKD').replace(/\p{M}/gu,'').trim().toLowerCase().replace(/ß/g,'ss').replace(/\s+/g,' ');
export function referenceAddressKey(a:ReferenceAddress):string{
 return JSON.stringify([normalize(a.street),normalize(a.houseNumber),normalize(a.postalCode).replace(/[\s-]/g,''),normalize(a.city)]);
}
export async function referenceAddressHash(a:ReferenceAddress):Promise<string>{
 const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(referenceAddressKey(a)));
 return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
}
