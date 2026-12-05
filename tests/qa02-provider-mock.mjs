const originalFetch=globalThis.fetch;
globalThis.fetch=async (input,init)=>{
 const url=new URL(typeof input==='string'?input:input instanceof URL?input.href:input.url);
 if(url.hostname==='nominatim.openstreetmap.org'){
  const query=url.searchParams.get('q')||'';
  const match={lat:'51',lon:'8',display_name:'Synthetic fixture',address:{state:'Test'}};
  if(query.startsWith('Offline'))throw Error('Synthetic network failure');
  if(query.startsWith('Failure'))return new Response('',{status:503});
  if(query.startsWith('Empty'))return Response.json([]);
  if(query.startsWith('Invalid'))return Response.json([{...match,lat:'999'},{...match,lon:'NaN'},{...match,lat:' '}]);
  if(query.startsWith('Ambiguous'))return Response.json([match,{...match,lat:'52'}]);
  if(query.startsWith('Valid'))return Response.json([match]);
  throw Error('Unexpected synthetic query');
 }
 if(url.hostname==='overpass-api.de'){
  const query=new URLSearchParams(init?.body).get('data')||'';
  if(query.includes('around:45,54,8'))throw Error('Synthetic network failure');
  if(query.includes('around:45,53,8'))return new Response('',{status:503});
  if(query.includes('around:45,52,8'))return Response.json({elements:[]});
  if(query.includes('around:45,51,8'))return Response.json({elements:[{type:'way',id:1,tags:{building:'yes'}},{type:'way',id:2,tags:{leisure:'park'}}]});
  throw Error('Unexpected synthetic coordinates');
 }
 if(['127.0.0.1','localhost'].includes(url.hostname))return originalFetch(input,init);
 throw Error('External fetch blocked in GIS test');
};
