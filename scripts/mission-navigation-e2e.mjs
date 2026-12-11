import assert from 'node:assert/strict';
import {spawn,execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {createServer as createHttps} from 'node:https';
import {request} from 'node:http';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {chromium} from 'playwright';

const dir=mkdtempSync(join(tmpdir(),'resourceloop-nav-'));
const password='synthetic-ci-only-password';
const origin='https://127.0.0.1:3443';
const backend=3100;
const key=join(dir,'key.pem'),cert=join(dir,'cert.pem');
execFileSync('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-days','1','-subj','/CN=localhost','-keyout',key,'-out',cert],{stdio:'ignore'});
const server=spawn(process.execPath,['--import','tsx','server.ts'],{env:{...process.env,PORT:String(backend),NODE_ENV:'production',RESOURCELOOP_PILOT:'enabled',RESOURCELOOP_PILOT_ORIGIN:origin,RESOURCELOOP_PILOT_PASSWORD_SHA256:createHash('sha256').update(password).digest('hex'),RESOURCELOOP_EXTERNAL_AI:'disabled',RESOURCELOOP_VALIDATION_SHEET_ID:'',RESOURCELOOP_SHEETS_SERVICE_ACCOUNT_JSON:''},stdio:'inherit'});
const proxy=createHttps({key:readFileSync(key),cert:readFileSync(cert)},(req,res)=>{
 const upstream=request({hostname:'127.0.0.1',port:backend,path:req.url,method:req.method,headers:{...req.headers,'x-forwarded-proto':'https'}},r=>{res.writeHead(r.statusCode??500,r.headers);r.pipe(res);});
 upstream.on('error',()=>{res.writeHead(502);res.end();});req.pipe(upstream);
});
let browser;
try{
 await new Promise(resolve=>proxy.listen(3443,'127.0.0.1',resolve));
 let ready=false;
 for(let i=0;i<80;i++){try{ready=(await fetch('http://127.0.0.1:'+backend+'/health')).ok;if(ready)break;}catch{}await new Promise(r=>setTimeout(r,250));}
 assert(ready,'isolated pilot starts');
 browser=await chromium.launch({headless:true});
 const context=await browser.newContext({ignoreHTTPSErrors:true,httpCredentials:{username:'pilot',password},viewport:{width:1440,height:1000}});
 const page=await context.newPage();
 await page.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
 page.on('pageerror',error=>console.error('Browser error:',error.message));
 await page.goto(origin+'/circular-mission');
 await page.getByText('Testfall passend geladen.',{exact:true}).waitFor();
 await page.getByRole('checkbox',{name:/Ich nehme freiwillig teil/}).check();
 await page.getByRole('button',{name:'Mission starten',exact:true}).click();
 const nav=page.getByRole('navigation',{name:'Hauptnavigation'});
 const mission=page.getByRole('region',{name:'IHK Rescue Challenge'});
 const open=async(name)=>{
  await mission.getByRole('button',{name:'Aufgabe starten',exact:true}).click();
  const button=nav.getByRole('button',{name,exact:true});
  await button.click();
  await nav.getByRole('button',{name,exact:true}).and(nav.locator('[aria-current="page"]')).waitFor();
 };
 const submit=()=>mission.getByRole('button',{name:'Antwort abgeben',exact:true}).click();
 await open('Product Twin');
 await page.getByRole('heading',{name:/Product Twin \/ Resource DNA/}).waitFor({state:'visible'});
 await mission.getByLabel('Nettofläche in m²',{exact:true}).fill('24');
 await submit();
 await open('Szenarienvergleich');
 await page.getByRole('heading',{name:/Interaktiver Szenarienvergleich/}).waitFor();
 await mission.getByLabel('R2 netto in EUR',{exact:true}).fill('47000');
 await mission.getByLabel('R3 netto in EUR',{exact:true}).fill('56500');
 await submit();
 await open('Circular Decision Compass');
 await mission.getByRole('radio',{name:'Nein',exact:true}).check();
 await submit();
 await mission.getByRole('radio',{name:'4',exact:true}).check();
 const responsePromise=page.waitForResponse(r=>r.url().endsWith('/api/pilot/mission-results')&&r.request().method()==='POST');
 await mission.getByRole('button',{name:'Ergebnis übermitteln',exact:true}).click();
 const response=await responsePromise;
 assert.equal(response.status(),201,'isolated pilot accepts protocol');
 await mission.getByText('Messprotokoll übermittelt.',{exact:true}).waitFor();
 await mission.getByText('Eigenes Messprotokoll anzeigen',{exact:true}).click();
 const result=JSON.parse(await mission.locator('pre').innerText());
 for(const [i,name] of ['product_twin','scenario_comparison','decision_compass'].entries()){
  assert(result.entries[i].modules.includes(name),'Missing tracking: '+name);
  assert.equal(result.entries[i].correct,true);
  assert(result.entries[i].elapsedMs>0);
  console.log('PASS '+result.entries[i].id+' '+name);
 }
 assert.equal(result.totalTaskMs,result.entries.reduce((n,e)=>n+e.elapsedMs,0));
 console.log('PASS mission navigation and submission (synthetic CI, not user validation)');
}finally{
 await browser?.close();
 proxy.close();
 server.kill();
 rmSync(dir,{recursive:true,force:true});
}
