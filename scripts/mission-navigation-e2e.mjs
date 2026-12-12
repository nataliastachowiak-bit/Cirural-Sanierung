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
const server=spawn(process.execPath,['--import','tsx','server.ts'],{env:{...process.env,PORT:String(backend),NODE_ENV:'production',RESOURCELOOP_PILOT:'enabled',RESOURCELOOP_PILOT_ORIGIN:origin,RESOURCELOOP_PILOT_PASSWORD_SHA256:createHash('sha256').update(password).digest('hex'),RESOURCELOOP_EXTERNAL_AI:'disabled',RESOURCELOOP_VALIDATION_SHEET_ID:'',RESOURCELOOP_SHEETS_SERVICE_ACCOUNT_JSON:'',RESOURCELOOP_VALIDATION_REQUIRE_DURABLE:'disabled'},stdio:'inherit'});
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
 const run=async({caseId,participant,mobile})=>{
  const context=await browser.newContext({ignoreHTTPSErrors:true,...(participant?{}:{httpCredentials:{username:'pilot',password}}),viewport:mobile?{width:390,height:844}:{width:1440,height:1000},isMobile:mobile,hasTouch:mobile,deviceScaleFactor:1});
  try{
   const page=await context.newPage();
   const errors=[];
   page.on('pageerror',error=>errors.push(error.message));
   await page.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
   const response=await page.goto(origin+(participant?'/participant?case='+caseId:'/circular-mission'));
   assert.equal(response.status(),200);
   assert(!response.headers()['www-authenticate'],'no login prompt');
   const mission=page.getByRole('region',{name:'IHK Rescue Challenge'});
   await mission.getByText('Testfall passend geladen.',{exact:true}).waitFor();
   const startButton=mission.getByRole('button',{name:'Mission starten',exact:true});
   assert(await startButton.isDisabled(),'consent required');
   await mission.getByRole('checkbox',{name:/Ich nehme freiwillig teil/}).check();
   await startButton.click();
   const open=async(name,label,target)=>{
    await mission.getByText(/Zeitmessung ist noch nicht aktiv/).waitFor();
    await mission.getByRole('button',{name:'Aufgabe starten',exact:true}).click();
    await mission.getByText('Zeitmessung aktiv',{exact:true}).waitFor();
    assert(await mission.getByRole('button',{name:'Antwort abgeben',exact:true}).isDisabled(),'empty answer blocked');
    if(participant){
     await mission.getByText('Wo finde ich die Informationen?',{exact:true}).click();
     const jump=mission.getByRole('button',{name:label,exact:true});
     await jump.click();
     await mission.getByText('Du bist bereits im richtigen Modul.',{exact:true}).waitFor();
     await mission.getByText('Gesuchter Bereich geöffnet.',{exact:true}).waitFor();
     assert.equal(await page.evaluate(()=>document.activeElement?.id),target);
     await page.getByRole('button',{name:/Zur Antwort zurück/}).click();
     await jump.click();
     await mission.getByText('Gesuchter Bereich geöffnet.',{exact:true}).waitFor();
     await page.getByRole('button',{name:/Zur Antwort zurück/}).click();
    }else{
     const nav=page.getByRole('navigation',{name:'Hauptnavigation'});
     const button=nav.getByRole('button',{name,exact:true});
     await button.click();
     await button.and(nav.locator('[aria-current="page"]')).waitFor();
    }
   };
   const submit=()=>mission.getByRole('button',{name:'Antwort abgeben',exact:true}).click();
   await open('Product Twin','Zur Mengenberechnung','mission-quantity');
   await page.getByRole('heading',{name:/Product Twin \/ Resource DNA/}).waitFor();
   await mission.getByLabel('Nettofläche in m²',{exact:true}).fill('24');
   await submit();
   await open('Circular Decision Compass','Zum Decision Compass – Wirtschaftlichkeit','mission-strategy-selector');
   await page.getByRole('heading',{name:/Circular Decision Compass/}).waitFor();
   if(!participant)await page.locator('#mission-layer-ECONOMIC').click();
   for(const [strategy,expected] of [['R2_REPAIR_REUSE',caseId==='X'?'47.000':'48.000'],['R3_REFURBISH',caseId==='X'?'56.500':'57.500']]){
    const card=page.locator('#mission-strategy-'+strategy);
    assert((await card.innerText()).includes(expected+' € netto'),'wrong strategy card value');
    await card.click();
    assert((await page.locator('#mission-total-net-cost').innerText()).includes(expected+' €'),'wrong economic detail value');
   }
   await mission.getByLabel('R2 netto in EUR',{exact:true}).fill(caseId==='X'?'47000':'48000');
   await mission.getByLabel('R3 netto in EUR',{exact:true}).fill(caseId==='X'?'56500':'57500');
   await submit();
   await open('Circular Decision Compass','Zur technischen Prüfung','mission-technical');
   if(!participant)await page.locator('#mission-layer-TECHNICAL').click();
   await page.locator('#mission-technical').waitFor();
   await mission.getByRole('radio',{name:'Nein',exact:true}).check();
   await submit();
   await mission.locator('input[name="rating"]').nth(3).check();
   await mission.locator('input[name="usability"]').nth(4).check();
   const endpoint=participant?'/api/participant/mission-results':'/api/pilot/mission-results';
   const responsePromise=page.waitForResponse(r=>r.url().endsWith(endpoint)&&r.request().method()==='POST');
   await mission.getByRole('button',{name:'Ergebnis übermitteln',exact:true}).click();
   const resultResponse=await responsePromise;
   assert.equal(resultResponse.status(),201);
   assert.equal((await resultResponse.json()).storage,'EPHEMERAL');
   await mission.getByText(/Messprotokoll nur vorübergehend gespeichert/).waitFor();
   await mission.getByText('Eigenes Messprotokoll anzeigen',{exact:true}).click();
   const result=JSON.parse(await mission.locator('pre').innerText());
   assert.equal(result.caseId,caseId);
   assert.equal(result.rating,4);
   assert.equal(result.usability,5);
   for(const [i,name] of ['product_twin','decision_compass','decision_compass'].entries()){
    assert(result.entries[i].modules.includes(name),'Missing tracking: '+name);
    assert.equal(result.entries[i].correct,true);
    assert(result.entries[i].elapsedMs>0);
    assert.equal(result.entries[i].helpUses,participant?1:0);
    console.log('PASS '+caseId+' '+result.entries[i].id+' '+name);
   }
   assert.equal(result.totalTaskMs,result.entries.reduce((n,e)=>n+e.elapsedMs,0));
   assert.equal(errors.length,0,errors.join('; '));
   if(participant){
    const gis=page.getByRole('region',{name:'GIS Entdeckungsmission'});
    await gis.waitFor();
    assert.equal(await gis.getByRole('button',{name:'Adresse suchen'}).count(),0,'GIS needs consent');
    await gis.getByRole('checkbox').check();
    let searches=0,tiles=0;
    await page.route('**/api/participant/gis/geocode',route=>{
      assert.equal(route.request().headers()['x-external-gis-consent'],'confirmed');
      assert(route.request().headers()['x-participant-session'],'GIS has own token');
      searches++;
      return route.fulfill({json:{status:'VERIFIED',matches:[{displayName:'Synthetisches Testgebäude, Berlin',lat:52.52,lon:13.405}]}});
    });
    await page.route('https://tile.openstreetmap.org/**',route=>{
      tiles++;
      return route.fulfill({contentType:'image/png',body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aLuoAAAAASUVORK5CYII=','base64')});
    });
    await gis.getByLabel('Straße',{exact:true}).fill('Teststraße');
    await gis.getByLabel('Hausnummer',{exact:true}).fill('1');
    await gis.getByLabel('PLZ',{exact:true}).fill('10115');
    await gis.getByLabel('Ort',{exact:true}).fill('Berlin');
    await gis.getByRole('button',{name:'Adresse suchen'}).click();
    await gis.getByText('Karte geladen.',{exact:true}).waitFor();
    assert.equal(searches,1);assert(tiles>0,'map tiles requested');
    const map=gis.locator('[aria-label="Interaktive Standortkarte"]');
    await map.locator('.leaflet-interactive').waitFor();
    await gis.getByLabel('Hat die Karte den gesuchten Standort angezeigt?').selectOption('yes');
    await gis.getByRole('button',{name:'GIS-Feedback erstellen'}).click();
    assert.deepEqual(JSON.parse(await gis.locator('pre').innerText()),{version:'RL-GIS-01',outcome:'yes',mapLoaded:true});
    await gis.getByRole('checkbox').uncheck();
    assert.equal(await map.count(),0,'consent withdrawn removes map');
    assert.equal(await gis.getByRole('button',{name:'Adresse suchen'}).count(),0);
    assert.equal(errors.length,0,errors.join('; '));
    console.log('PASS '+caseId+' GIS consent, fixture address, fixture tiles, marker, feedback and withdrawal; not live provider validation');
    const protectedResponse=await context.request.get(origin+'/api/workspace');
    assert.equal(protectedResponse.status(),401,'participant cannot access protected workspace');
   }
   console.log('PASS '+(participant?'password-free participant':'protected pilot')+' '+caseId+' '+(mobile?'mobile':'desktop')+' consent, navigation, feedback, honest storage receipt');
   return result.runId;
  }finally{await context.close();}
 };
 const verifyIsolatedWorkspaces=async()=>{
  const context=await browser.newContext({ignoreHTTPSErrors:true,httpCredentials:{username:'pilot',password},viewport:{width:1440,height:1000}});
  try{
   const a=await context.newPage(),b=await context.newPage();
   let writes=0;
   for(const p of [a,b]){
    p.on('request',req=>{if(req.url().endsWith('/api/workspace')&&req.method()==='PUT')writes++;});
    await p.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
   }
   await Promise.all([a.goto(origin),b.goto(origin)]);
   const edit=async(p,year)=>{
    await p.getByRole('navigation',{name:'Hauptnavigation'}).getByRole('button',{name:'Building Intelligence',exact:true}).click();
    await p.getByRole('checkbox',{name:'Baujahr unbekannt'}).uncheck();
    await p.getByPlaceholder('z. B. 1984').fill(String(year));
    await p.getByRole('button',{name:'Gebäudeanalyse starten'}).click();
    await p.waitForFunction(year=>JSON.parse(sessionStorage.getItem('resourceloop_protected_pilot_tab_v2')||'{}').projects?.[0]?.buildings?.[0]?.profile?.constructionYear===year,year);
   };
   await Promise.all([edit(a,1975),edit(b,2000)]);
   await Promise.all([a.reload(),b.reload()]);
   for(const [p,year] of [[a,1975],[b,2000]]){
    await p.getByRole('navigation',{name:'Hauptnavigation'}).getByRole('button',{name:'Building Intelligence',exact:true}).click();
    assert.equal(await p.getByPlaceholder('z. B. 1984').inputValue(),String(year));
    assert.equal(await p.getByText(/Speicherkonflikt/).count(),0);
   }
   a.once('dialog',dialog=>dialog.accept());
   await a.getByRole('button',{name:'Fall Y neu starten'}).click();
   await a.waitForFunction(()=>JSON.parse(sessionStorage.getItem('resourceloop_protected_pilot_tab_v2')||'{}').projects?.[0]?.name==='IHK SYNTHETIC Y');
   assert.equal(await b.getByPlaceholder('z. B. 1984').inputValue(),'2000');
   assert.equal(writes,0,'isolated pilot must not write shared workspace');
   console.log('PASS two protected tabs: independent edits, reload, local reset, no shared workspace writes');
  }finally{await context.close();}
 };

 const verifyLocationSharing=async()=>{
  const opts={ignoreHTTPSErrors:true,httpCredentials:{username:'pilot',password}};
  const owner=await browser.newContext(opts),guest=await browser.newContext(opts);
  try{
   const p=await owner.newPage();
   await p.goto(origin+'/#location-setup');
   const button=p.getByRole('button',{name:'Privaten Freigabelink erstellen',exact:true});
   await button.click();
   await p.getByRole('status').filter({hasText:'Bitte ergänzen:'}).waitFor();
   const fields=['Straße','Hausnummer','PLZ','Stadt','Land'];
   const first=['Teststraße','12','12345','Teststadt','Deutschland'],second=['Testweg','34','23456','Testort','Polen'];
   for(let i=0;i<5;i++)await p.getByLabel(fields[i],{exact:true}).first().fill(first[i]);
   const fixture=async color=>Buffer.from(await p.evaluate(color=>{const c=document.createElement('canvas');c.width=32;c.height=32;const ctx=c.getContext('2d');ctx.fillStyle=color;ctx.fillRect(0,0,32,32);return c.toDataURL('image/png').split(',')[1];},color),'base64');
   await p.getByLabel('Referenzfoto',{exact:true}).setInputFiles({name:'one.png',mimeType:'image/png',buffer:await fixture('#ff0000')});
   await p.getByRole('checkbox',{name:/Zweiten Standort/}).check();
   for(let i=0;i<5;i++)await p.getByLabel(fields[i],{exact:true}).last().fill(second[i]);
   await p.getByLabel('Zweites Referenzfoto',{exact:true}).setInputFiles({name:'two.png',mimeType:'image/png',buffer:await fixture('#0000ff')});
   await p.getByRole('checkbox',{name:/Ich möchte das Foto bewusst/}).check();
   await button.click();
   const link=p.getByRole('textbox',{name:'Privater Freigabelink'});
   await link.waitFor();
   const q=await guest.newPage();
   await q.goto(await link.inputValue());
   const reveal=async(parts)=>{
    for(let i=0;i<5;i++)await q.getByLabel(['Straße','Hausnummer','PLZ','Ort','Land'][i],{exact:true}).fill(parts[i]);
    await q.getByRole('button',{name:'Gebäudeanalyse starten'}).click();
    const image=q.getByRole('img',{name:'Persönliches Standort-Referenzbild'});
    await image.waitFor();
    return image.evaluate(async img=>{await img.decode();const c=document.createElement('canvas');c.width=1;c.height=1;const ctx=c.getContext('2d');ctx.drawImage(img,0,0,1,1);return Array.from(ctx.getImageData(0,0,1,1).data);});
   };
   const red=await reveal(first),blue=await reveal(second);
   assert(red[0]>200&&red[2]<30,'First image correctly assigned');
   assert(blue[2]>200&&blue[0]<30,'Second image correctly assigned');
   await p.getByRole('button',{name:'Freigabe widerrufen'}).click();
   await p.getByRole('status').filter({hasText:'Freigabe widerrufen'}).waitFor();
   await q.getByRole('button',{name:'Gebäudeanalyse starten'}).click();
   await q.getByRole('status').filter({hasText:'keine gültige persönliche Freigabe'}).waitFor();
   assert.equal(await q.getByRole('img',{name:'Persönliches Standort-Referenzbild'}).count(),0);
   console.log('PASS location sharing: validation, two encrypted images, separate context, correct assignment, revocation');
  }finally{await owner.close();await guest.close();}
 };
 await verifyLocationSharing();
 await verifyIsolatedWorkspaces();
 await run({caseId:'X',participant:false,mobile:false});
 const [x,y]=await Promise.all([run({caseId:'X',participant:true,mobile:false}),run({caseId:'Y',participant:true,mobile:true})]);
 assert.notEqual(x,y,'independent participant sessions');
 console.log('PASS separate participant sessions X/Y (synthetic browser QA, not user validation)');
}finally{
 await browser?.close();
 proxy.close();
 server.kill();
 rmSync(dir,{recursive:true,force:true});
}
