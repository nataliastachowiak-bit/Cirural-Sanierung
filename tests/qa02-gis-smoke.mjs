import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
import { setTimeout as sleep } from 'node:timers/promises';
const port=39732;
const base='http://127.0.0.1:'+port;
const server=spawn(process.execPath,['--import','tsx','--import','./tests/qa02-provider-mock.mjs','server.ts'],{env:{...process.env,PORT:String(port),NODE_ENV:'production',GEMINI_API_KEY:''},stdio:'inherit'});
async function post(path,body) {
 const response=await fetch(base+path,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(6000)});
 return [response.status,await response.json()];
}
try {
 let ready=false;
 for(let i=0;i<60;i++){if(server.exitCode!==null)throw Error('Server exited');try{ready=(await fetch(base+'/api/health',{signal:AbortSignal.timeout(1000)})).ok;if(ready)break;}catch{}await sleep(500);}
 assert.ok(ready,'Server ready');
 for(const [street,expected,status,count] of [['Valid',200,'VERIFIED',1],['Ambiguous',200,'AMBIGUOUS',2],['WrongNumber',200,'AMBIGUOUS',1],['WrongCountry',200,'UNAVAILABLE',0],['Empty',200,'UNAVAILABLE',0],['Fallback',200,'VERIFIED',1],['WrongPostcode',200,'AMBIGUOUS',1],['Invalid',200,'UNAVAILABLE',0],['Failure',502,'UNAVAILABLE',0],['Offline',503,'UNAVAILABLE',0]]){
  const [http,data]=await post('/api/geo/geocode',{street,houseNumber:'42',postalCode:'12345',city:'Synthetic test city',country:'Deutschland'});
  assert.equal(http,expected,street);assert.equal(data.status,status,street);assert.equal(data.matches.length,count,street);if(street==='WrongPostcode')assert.match(data.message,/nicht exakt bestätigt/);console.log('PASS geocode '+street);
 }
 assert.equal((await post('/api/geo/geocode',{street:' ',houseNumber:'42',city:'Test'}))[0],400);
 assert.equal((await post('/api/geo/building-context',{lat:91,lon:8}))[0],400);
 console.log('PASS input validation');
 for(const [lat,expected,status,found] of [[51,200,'AVAILABLE',true],[52,200,'PARTIAL',false],[53,502,'UNAVAILABLE',undefined],[54,503,'UNAVAILABLE',undefined]]){
  const [http,data]=await post('/api/geo/building-context',{lat,lon:8});
  assert.equal(http,expected);assert.equal(data.osmStatus,status);assert.equal(data.buildingFound,found);console.log('PASS context '+status);
 }
}finally{server.kill('SIGTERM');}
