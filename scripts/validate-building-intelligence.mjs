#!/usr/bin/env node
// ResourceLoop AI BI-01–03: opt-in, read-only local API acceptance probe.
// Run from repo root: node scripts/validate-building-intelligence.mjs
// Add --geo only after configuring and authorizing the geocoding provider.
// Optional JSON evidence: redirect stdout to a local file outside Git.
// No project writes, AI calls, automatic risk classification, or real user data.
import { setTimeout as sleep } from 'node:timers/promises';
import { execFileSync } from 'node:child_process';

const geo = process.argv.includes('--geo');
const base = new URL(process.env.RL_BASE_URL || 'http://127.0.0.1:3000');
if (base.protocol !== 'http:' || !['127.0.0.1','localhost'].includes(base.hostname) || base.username || base.password || base.pathname !== '/' || base.search || base.hash) {
  throw new Error('RL_BASE_URL must be an HTTP loopback origin');
}
let commit = 'UNKNOWN';
try { commit = execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(); } catch {}
const startedAt = new Date().toISOString();
const rows = [];
const record = (id, status, evidence={}) => rows.push({...evidence,id,status,at:new Date().toISOString()});
async function call(path, body) {
  try {
    const response = await fetch(new URL(path,base),{
      method:body===undefined?'GET':'POST',
      headers:body===undefined?{'Accept':'application/json'}:{'Accept':'application/json','Content-Type':'application/json'},
      ...(body===undefined?{}:{body:JSON.stringify(body)}),
      redirect:'error',signal:AbortSignal.timeout(15000)
    });
    const text=await response.text();
    let data;
    try{data=JSON.parse(text);}catch{}
    return {http:response.status,data,contentType:response.headers.get('content-type')||''};
  }catch(e){return {error:e.name};}
}
const summarize = r => ({http:r.http??null,contentType:r.contentType??null,providerStatus:r.data?.status??r.data?.osmStatus??null,retrievedAt:r.data?.retrievedAt??null,message:typeof r.data?.message==='string'?r.data.message.slice(0,250):null,error:r.error??null});
const blocked = r => r.error || [429,502,503,504].includes(r.http);
function check(id,r,pass){
  record(id,pass(r)?'PASS':blocked(r)?'BLOCKED':'FAIL',summarize(r));
}
const health=await call('/api/health');
check('BI-HEALTH',health,r=>r.http===200&&r.data?.ok===true&&r.data?.publicRelease===false);
if(rows[0].status==='PASS'){
  for(const key of ['flood','rain','geology','weather']){
    const r=await call('/api/geo/risk-capabilities/'+key);
    const xml=r.data?.xml;
    check('WMS-'+key,r,x=>x.http===200&&x.data?.status==='AVAILABLE'&&typeof xml==='string'&&/<(?:\w+:)?(?:WMS_Capabilities|WMT_MS_Capabilities)\b/i.test(xml)&&/<(?:\w+:)?Layer\b/i.test(xml)&&Boolean(x.data.retrievedAt));
    if(blocked(r)){
      record('WMS-'+key+'-fallback',r.data?.status==='UNAVAILABLE'?'PASS':r.error?'BLOCKED':'FAIL',summarize(r));
    }
  }
  for(const key of ['ground','contamination']){
    const r=await call('/api/geo/risk-capabilities/'+key);
    check('MANUAL-'+key,r,x=>x.http===400&&x.data?.status==='MANUAL_IMPORT_REQUIRED');
  }
  const badKey=await call('/api/geo/risk-capabilities/not-a-risk-source');
  check('WMS-invalid-key',badKey,x=>x.http===404&&x.data?.status==='UNAVAILABLE');
  const badCoords=await call('/api/geo/building-context',{lat:91,lon:8});
  check('GIS-invalid-coordinates',badCoords,x=>x.http===400);
  const cases=[
    {id:'BI-01',street:'Niederwall',houseNumber:'23',postalCode:'33602',city:'Bielefeld',country:'Deutschland'},
    {id:'BI-02',street:'Ostkorso',houseNumber:'8',postalCode:'32545',city:'Bad Oeynhausen',country:'Deutschland'},
    {id:'BI-03',street:'Brinckmannstraße',houseNumber:'5',postalCode:'40225',city:'Düsseldorf',country:'Deutschland'}
  ];
  for(const {id,...address} of cases){
    if(!geo){record(id+'-geocode','NOT_RUN',{reason:'--geo required; authorized provider configuration only'});record(id+'-overpass','NOT_RUN');continue;}
    const r=await call('/api/geo/geocode',address);
    const matches=Array.isArray(r.data?.matches)?r.data.matches:[];
    const exact=matches.filter(m=>m.precision==='ADDRESS'&&Number.isFinite(m.lat)&&Number.isFinite(m.lon)&&Math.abs(m.lat)<=90&&Math.abs(m.lon)<=180);
    const good=r.http===200&&r.data?.status==='AMBIGUOUS'&&exact.length===1;
    record(id+'-geocode',good?'PASS':blocked(r)||r.data?.status==='UNAVAILABLE'||r.data?.status==='AMBIGUOUS'?'BLOCKED':'FAIL',{...summarize(r),candidateCount:matches.length,exactCount:exact.length,manualConfirmationRequired:true});
    // A unique address match is not a verified building. This is a read-only
    // adapter probe of a candidate location, not a saved site confirmation.
    if(good){
      const {lat,lon}=exact[0];
      const b=await call('/api/geo/building-context',{lat,lon,street:address.street,houseNumber:address.houseNumber,postalCode:address.postalCode});
      const found=b.http===200&&b.data?.osmStatus==='AVAILABLE'&&b.data?.buildingFound===true&&Object.keys(b.data?.buildingTags??{}).length>0;
      const partial=b.http===200&&b.data?.osmStatus==='PARTIAL'&&b.data?.buildingFound===false&&Object.keys(b.data?.buildingTags??{}).length===0;
      record(id+'-overpass',found?'PASS':partial||blocked(b)?'BLOCKED':'FAIL',{...summarize(b),buildingFound:b.data?.buildingFound??null,candidateCount:b.data?.candidateCount??null,independentSiteCheckRequired:true});
    }else record(id+'-overpass','NOT_RUN',{reason:'No single valid exact address candidate'});
    await sleep(1200);
  }
}else{
  record('BI-adapters','NOT_RUN',{reason:'Local health check not passed'});
}
for(const id of ['WMS-GetMap-and-ALKIS','DWD-warning-validity','GIS-site-change-in-UI','measure-cost-export-E2E','independent-building-source-review']){
  record(id,'NOT_RUN',{reason:'Manual browser/source verification required'});
}
console.log(JSON.stringify({kind:'ResourceLoop BI adapter probe',commit,startedAt,finishedAt:new Date().toISOString(),geoOptIn:geo,scope:'local read-only API probe; no building or user validation',rows},null,2));
process.exitCode=rows.some(x=>x.status==='FAIL')?1:rows.some(x=>x.status==='BLOCKED'||x.status==='NOT_RUN')?2:0;
