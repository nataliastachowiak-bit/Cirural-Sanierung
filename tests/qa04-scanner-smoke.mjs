import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
import { setTimeout as sleep } from 'node:timers/promises';
const port=39734, base='http://127.0.0.1:'+port;
const server=spawn(process.execPath,['--import','tsx','--import','./tests/qa02-provider-mock.mjs','server.ts'],{env:{...process.env,PORT:String(port),NODE_ENV:'production',GEMINI_API_KEY:'MY_GEMINI_API_KEY',RESOURCELOOP_EXTERNAL_AI:'enabled'},stdio:'inherit'});
const png='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a0d8AAAAASUVORK5CYII=';
const image={imageBase64:png,mimeType:'image/png'};
const scan='/api/ai/scan',doc='/api/ai/document-extract';
try{
 let ready=false;
 for(let i=0;i<60;i++){if(server.exitCode!==null)throw Error('Server exited');try{ready=(await fetch(base+'/api/health',{signal:AbortSignal.timeout(1000)})).ok;if(ready)break;}catch{}await sleep(500);}
 assert.ok(ready,'Server ready');
 const privacyCases=[
 [scan,image],
 [doc,{fileName:'Synthetic.txt',documentType:'TEST',textContent:'Synthetic test'}],
 ['/api/ai/building-briefing',{address:'Not sent',constructionYear:2000,buildingType:'Test',buildingUsage:'Test',geometrySummary:'Test',knownMaterials:[],climateRisksSummary:''}],
 ['/api/ai/copilot',{question:'Synthetic question',projectContext:{isDemo:true}}]
 ];
 for(const [path,body] of privacyCases){
 const rejected=await fetch(base+path,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});
 assert.equal(rejected.status,403,path+' without consent');
 const accepted=await fetch(base+path,{method:'POST',headers:{'content-type':'application/json','X-External-AI-Consent':'confirmed'},body:JSON.stringify(body)});
 assert.equal(accepted.status,503,path+' confirmed but no API key');
 console.log('PASS privacy consent '+path);
 }
 const cases=[
 ['missing file',scan,{},400],
 ['invalid base64',scan,{imageBase64:'!!!!',mimeType:'image/png'},400],
 ['wrong signature',scan,{...image,mimeType:'image/jpeg'},400],
 ['data URL MIME mismatch',scan,{...image,imageBase64:'data:image/jpeg;base64,'+png},400],
 ['unsupported MIME',scan,{...image,mimeType:'image/gif'},400],
 ['valid single file without AI',scan,image,503],
 ['valid two files without AI',scan,{images:[image,image]},503],
 ['empty array',scan,{images:[]},400],
 ['six files',scan,{images:Array(6).fill(image)},400],
 ['one invalid file in batch',scan,{images:[image,{...image,imageBase64:'bad!'}]},400],
 ['missing document',doc,{fileName:'test.pdf',documentType:'TEST'},400],
 ['invalid document',doc,{fileName:'test.pdf',documentType:'TEST',fileBase64:png,mimeType:'application/pdf'},400],
 ['text document without AI',doc,{fileName:'test.txt',documentType:'TEST',textContent:'Synthetic test'},503]
 ];
 for(const [name,path,body,status] of cases){
 const response=await fetch(base+path,{method:'POST',headers:{'content-type':'application/json','X-External-AI-Consent':'confirmed'},body:JSON.stringify(body),signal:AbortSignal.timeout(6000)});
 const data=await response.json();assert.equal(response.status,status,name);assert.equal(typeof data.error,'string',name);console.log('PASS scanner '+name);
 }
}finally{server.kill('SIGTERM');}
