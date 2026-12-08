import assert from 'node:assert/strict';
import {chromium,request} from 'playwright';
import {mkdirSync,readFileSync} from 'node:fs';
const base='https://resourceloop-pilot.onrender.com';
const password=process.env.PILOT_QA_PASSWORD;
if(!password)throw Error('Missing GitHub Actions secret PILOT_QA_PASSWORD');
if(process.env.PILOT_QA_RESET_ALLOWED!=='true')throw Error('Explicit permission for synthetic shared-workspace reset required');
const dir='qa-online-evidence';mkdirSync(dir,{recursive:true});
const browser=await chromium.launch({headless:true});
const anon=await request.newContext({baseURL:base,timeout:120000});
const api=await request.newContext({baseURL:base,httpCredentials:{username:'pilot',password,origin:base,send:'always'},timeout:120000});
const credentials={username:'pilot',password,origin:base};
const errors=[];
try{
 for(const path of ['/','/api/workspace','/api/health'])assert.equal((await anon.get(path)).status(),401,'Anonymous access denied: '+path);
 const health=await api.get('/api/health');assert.equal(health.status(),200);
 const mode=await health.json();assert.equal(mode.pilotMode,true);assert.equal(mode.externalAiEnabled,false);
 assert.match(health.headers()['x-robots-tag']??'',/noindex/);
 const context=await browser.newContext({viewport:{width:1440,height:1000},httpCredentials:credentials,acceptDownloads:true});
 await context.route('**/*',route=>route.request().url().startsWith(base+'/')?route.continue():route.abort());
 const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
 page.on('dialog',d=>d.accept());
 const go=async(label)=>{await page.getByRole('navigation',{name:'Hauptnavigation'}).getByRole('button',{name:label,exact:true}).click();await page.locator('main h1').first().waitFor({state:'visible'});};
 const reset=async(id)=>{
  const [hydrated]=await Promise.all([page.waitForResponse(r=>r.url()===base+'/api/workspace'&&r.request().method()==='PUT',{timeout:45000}),page.goto(base,{timeout:120000})]);
  await page.getByText('Geschützter IHK-Pilot · Nur synthetische Daten',{exact:true}).waitFor();
  // Wait for server-confirmed hydration before enabling reset.
  assert.equal(hydrated.status(),200,'Hydration save before reset '+id);
  const button=page.getByRole('button',{name:'Fall '+id+' neu starten',exact:true});
  await page.getByText('Lokal gespeichert',{exact:true}).waitFor();
  const [resetResponse]=await Promise.all([page.waitForResponse(r=>r.url()===base+'/api/pilot/reset'&&r.request().method()==='POST',{timeout:45000}),page.waitForEvent('framenavigated',{predicate:frame=>frame===page.mainFrame()&&frame.url()===base+'/',timeout:60000}),button.click({timeout:30000})]);
  assert.equal(resetResponse.status(),200,'Pilot reset HTTP status for '+id);
  await page.waitForLoadState('domcontentloaded',{timeout:60000});
  await page.getByText('IHK SYNTHETIC '+id,{exact:true}).first().waitFor({timeout:45000});
  await page.getByText('IHK Fassade '+id,{exact:true}).first().waitFor({timeout:45000});
  await page.getByRole('heading',{name:'Portfolio-Übersicht'}).waitFor();
  await page.getByText('Lokal gespeichert',{exact:true}).waitFor();
  const state=await (await api.get('/api/workspace')).json();
  assert.equal(state.state.projects.length,1);assert.equal(state.state.projects[0].isDemo,true);assert.equal(state.state.projects[0].name,'IHK SYNTHETIC '+id);assert.deepEqual(state.state.projects[0].decisions,[]);return state;
 };
 // Refuse to overwrite non-synthetic or already-used test sessions.
 const before=await (await api.get('/api/workspace')).json();
 assert.ok(before.state.projects.every(p=>p.isDemo&&/^IHK SYNTHETIC [XY]$/.test(p.name)&&p.decisions.length===0&&p.documents.length===0),'Pilot workspace must be unused; moderator must reset it first');
 for(const [id,a,b] of [['X',47000,56500],['Y',48000,57500]]){
  await reset(id);
  const metrics=page.getByRole('region',{name:'Portfolio Kennzahlen'});
  for(const [label,value] of [['Fehlende Nachweise','3'],['Dokumentierte Ressourcenpotenziale','UNKNOWN']]){
   const card=metrics.locator('div').filter({has:page.getByText(label,{exact:true})}).filter({has:page.getByText(value,{exact:true})}).last();
   await card.waitFor();assert.ok(await card.isVisible());
  }
  await page.screenshot({path:dir+'/'+id+'-dashboard.png',fullPage:true});
  await go('Data Trust Center');
  const gaps=page.getByTestId('facade-proof-gaps').locator('article').filter({hasText:'IHK Fassade '+id});
  await gaps.getByText('STOP · 3 kritische Nachweise offen').waitFor();
  for(const title of ['Tragfähigkeit / Befestigung','Schadstoff-/Materialnachweis','Brandschutz / Systemnachweis'])await gaps.getByText(title+' · UNKNOWN',{exact:true}).waitFor();
  await go('Szenarienvergleich');
  const row=page.getByRole('row').filter({hasText:'4. Welche Kosten entstehen?'});await row.waitFor();const costs=await row.innerText();
  for(const total of [a,b])assert.ok(costs.includes(total.toLocaleString('de-DE')+' € netto'));
  assert.equal((costs.match(/UNKNOWN/g)||[]).length,3);
  await page.screenshot({path:dir+'/'+id+'-costs.png',fullPage:true});
  await go('Circular Decision Compass');await page.getByRole('button',{name:'4. MCDA-Gewichtung'}).click();
  await page.getByText('Keine endgültige MCDA-Rangfolge angezeigt (Schutz vor Scheinpräzision)').waitFor();
  const note='Automatisierter synthetischer Online-Retest '+id;
  await page.getByPlaceholder('Begründung, offene Vorbehalte und nächste Prüfanforderungen festhalten…').fill(note);
  await page.getByRole('button',{name:'Entscheidungssnapshot speichern'}).click();
  await page.getByText(/Entscheidungs-Snapshot v\d+ im Decision Memory zur Prüfung gespeichert/).waitFor();
  await go('Decision Memory');const snap=page.locator('article').filter({hasText:note});
  await snap.getByText('PENDING_REVIEW',{exact:true}).waitFor();
  assert.equal(await snap.getByRole('button',{name:'Demo-Prüfstatus bestätigen'}).isEnabled(),false);
  await go('Reports');
  for(const [label,ext,magic] of [['PDF-Bericht herunterladen','pdf','%PDF-'],['Excel-Kalkulation (.xlsx)','xlsx','PK']]){
   const [dl]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:label,exact:true}).click()]);
   const file=dir+'/'+id+'.'+ext;await dl.saveAs(file);assert.equal(readFileSync(file).subarray(0,magic.length).toString(),magic);
  }
  await page.getByText('Lokal gespeichert',{exact:true}).waitFor();await page.reload();await go('Decision Memory');await page.locator('article').filter({hasText:note}).waitFor();
  const saved=(await (await api.get('/api/workspace')).json()).state.projects[0].decisions.find(d=>d.humanDecisionRationale===note);
  assert.ok(saved);assert.equal(saved.approval.decisionStatus,'PENDING_REVIEW');assert.deepEqual(saved.consideredScenarios.map(s=>s.totalNetCostEur),[null,a,b,null,null]);
  console.log('PASS '+id+' dashboard, proof gate, costs, decision memory, downloads and persistence');
 }
 // Restore a fresh X for the next moderator session.
 await reset('X');await context.close();
 const mobile=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true,httpCredentials:credentials});
 await mobile.route('**/*',route=>route.request().url().startsWith(base+'/')?route.continue():route.abort());
 const mp=await mobile.newPage();mp.on('pageerror',e=>errors.push(e.message));await mp.goto(base,{timeout:120000});await mp.getByRole('heading',{name:'Portfolio-Übersicht'}).waitFor();await mp.getByText('Lokal gespeichert',{exact:true}).waitFor();
 await mp.screenshot({path:dir+'/mobile-dashboard.png',fullPage:true});
 assert.ok(await mp.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+2),'Mobile document overflow');
 assert.deepEqual(errors,[]);await mobile.close();
 console.log('PASS online pilot desktop/mobile smoke and restored synthetic X');
}catch(error){for(const context of browser.contexts())for(const page of context.pages()){await page.screenshot({path:dir+'/failure.png',fullPage:true,timeout:5000}).catch(()=>{});}throw error;}finally{await api.dispose();await anon.dispose();await browser.close();}
