const URL='https://genesis.destatis.de/genesisWS/rest/2020/data/tablefile';
export const GENESIS_TABLE='61261-0001';
export async function fetchConstructionIndexTable(token:string|undefined,fetcher:typeof fetch=fetch){
 if(!token?.trim())return {status:'UNKNOWN' as const,reason:'GENESIS_TOKEN fehlt'};
 try{
  const response=await fetcher(URL,{method:'POST',redirect:'error',headers:{username:token.trim(),password:'','Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({name:GENESIS_TABLE,area:'free',format:'ffcsv',startyear:'2021',language:'de',job:'false'}),signal:AbortSignal.timeout(15000)});
  if(!response.ok||!response.body)return {status:'UNKNOWN' as const,reason:'GENESIS-Abruf fehlgeschlagen'};
  const reader=response.body.getReader();const chunks:Uint8Array[]=[];let total=0;
  while(true){const {done,value}=await reader.read();if(done)break;total+=value.length;if(total>5_000_000){await reader.cancel();return {status:'UNKNOWN' as const,reason:'Dateigrößenlimit überschritten'};}chunks.push(value);}
  const bytes=new Uint8Array(total);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}
  if(bytes[0]!==80||bytes[1]!==75||bytes[2]!==3||bytes[3]!==4)return {status:'UNKNOWN' as const,reason:'Keine erwartete ZIP-Datei erhalten'};
  return {status:'DOWNLOADED' as const,bytes,table:GENESIS_TABLE,source:'Statistisches Bundesamt (Destatis), Datenlizenz Deutschland – Namensnennung 2.0'};
 }catch{return {status:'UNKNOWN' as const,reason:'GENESIS nicht erreichbar'};}
}
