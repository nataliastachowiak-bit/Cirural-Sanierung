import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
import {mkdtempSync,rmSync,mkdirSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {setTimeout as sleep} from 'node:timers/promises';
const dir=mkdtempSync(join(tmpdir(),'rl-browser-'));
const base='http://127.0.0.1:39741';
const server=spawn(process.execPath,['--import','tsx','server.ts'],{env:{...process.env,PORT:'39741',NODE_ENV:'production',RESOURCELOOP_DATA_DIR:dir,RESOURCELOOP_EXTERNAL_AI:'disabled',GEMINI_API_KEY:'',GENESIS_TOKEN:''},stdio:'inherit'});
mkdirSync('qa09-browser-evidence',{recursive:true});
let browser;
try{
 let ready=false;for(let i=0;i<60;i++){try{ready=(await fetch(base+'/api/health')).ok;if(ready)break;}catch{}await sleep(500);}assert.ok(ready);
 browser=await chromium.launch({headless:true});
 const page=await browser.newPage({viewport:{width:1440,height:1000},acceptDownloads:true});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',route=>route.request().url().startsWith(base+'/')?route.continue():route.abort());
 await page.goto(base);
 const nav=page.getByRole('navigation',{name:'Hauptnavigation'});
 await nav.getByRole('button',{name:'Circular Decision Compass',exact:true}).click();
 await page.getByRole('heading',{name:/05 · Circular Decision Compass/}).waitFor();
 await page.getByRole('button',{name:'4. MCDA-Gewichtung'}).click();
 await page.getByText('Keine endgültige MCDA-Rangfolge angezeigt (Schutz vor Scheinpräzision)').waitFor();
 await page.evaluate(()=>window.scrollTo(0,0));
 await page.screenshot({path:'qa09-browser-evidence/01-compass.png',fullPage:true});
 const note='DEMO Browserprüfung – keine Fachfreigabe';
 await page.getByPlaceholder('Begründung, offene Vorbehalte und nächste Prüfanforderungen festhalten…').fill(note);
 await page.getByRole('button',{name:'Entscheidungssnapshot speichern'}).click();
 await page.getByText(/Entscheidungs-Snapshot v\d+ im Decision Memory zur Prüfung gespeichert/).waitFor();
 await nav.getByRole('button',{name:'Decision Memory',exact:true}).click();
 const entry=page.locator('article').filter({hasText:note});
 await entry.waitFor();
 assert.equal(await entry.getByRole('button',{name:'Demo-Prüfstatus bestätigen'}).isEnabled(),false);
 await entry.getByText('PENDING_REVIEW',{exact:true}).waitFor();
 await page.evaluate(()=>window.scrollTo(0,0));
 await page.screenshot({path:'qa09-browser-evidence/02-memory.png',fullPage:true});
 await nav.getByRole('button',{name:'Reports',exact:true}).click();
 for(const [label,name,signature] of [['PDF-Bericht herunterladen','report.pdf','%PDF-'],['Excel-Kalkulation (.xlsx)','report.xlsx','PK']]){
 const [download]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:label,exact:true}).click()]);
 await download.saveAs('qa09-browser-evidence/'+name);
 assert.ok(readFileSync('qa09-browser-evidence/'+name).subarray(0,signature.length).toString()===signature);
 }
 await page.evaluate(()=>window.scrollTo(0,0));
 await page.screenshot({path:'qa09-browser-evidence/03-reports.png',fullPage:true});
 await page.getByText('Lokal gespeichert',{exact:true}).waitFor();
 await page.reload();
 await nav.getByRole('button',{name:'Decision Memory',exact:true}).click();
 await page.locator('article').filter({hasText:note}).waitFor();
 // Exercise every navigation module with the isolated DEMO workspace.
 for(const label of ['Dashboard','Projekte','Building Intelligence','Smart Scanner','Product Twin','Material Intelligence','Circular Decision Compass','Szenarienvergleich','Decision Memory','Data Trust Center','Reports','Einstellungen']){
   await nav.getByRole('button',{name:label,exact:true}).click();
   await page.locator('main h1').first().waitFor({state:'visible'});
   await page.evaluate(()=>window.scrollTo(0,0));
   await page.screenshot({path:'qa09-browser-evidence/module-'+label.replace(/[^a-zA-Z0-9]+/g,'-')+'.png',fullPage:true});
   console.log('PASS module navigation: '+label);
 }

 // Functional acceptance, beyond navigation. All mutations are confined to the
 // disposable workspace above; no real user data, paid APIs or external AI.
 const go=async(label)=>{await nav.getByRole('button',{name:label,exact:true}).click();await page.locator('main h1').first().waitFor({state:'visible'});};
 const field=(label)=>page.locator('main label').filter({hasText:label}).locator('..').locator('input');
 const proof=async(label)=>{await page.evaluate(()=>window.scrollTo(0,0));await page.screenshot({path:'qa09-browser-evidence/functional-'+label+'.png',fullPage:true});console.log('PASS functional: '+label);};
 // Existing DEMO component: scenario duplication changes the comparison table.
 await go('Szenarienvergleich');
 const duplicate=page.locator('main button[title="Szenario duplizieren"]');
 const before=await duplicate.count();assert.ok(before>0,'Expected at least one DEMO scenario');
 await duplicate.first().click();
 await page.locator('main table').getByText(/\(Kopie\)/).first().waitFor({state:'visible'});
 assert.equal(await duplicate.count(),before+1);
 await proof('scenario-duplicate');
 // Project creation, context switching and JSON export.
 const projectName='QA09 SYNTHETIC acceptance project';
 await go('Projekte');
 await page.getByPlaceholder('Projektname *',{exact:true}).fill(projectName);
 await page.getByPlaceholder('Stadt (z. B. Essen)').fill('QA Teststadt');
 await page.getByRole('button',{name:'Projekt anlegen',exact:true}).click();
 const projectRow=page.locator('main tr').filter({hasText:projectName});
 await projectRow.waitFor();await projectRow.getByText('REAL',{exact:true}).waitFor();
 await projectRow.getByRole('button',{name:/^(Aktivieren|Aktiv)$/}).click();
 await page.getByRole('heading',{name:/01 · Building Intelligence/}).waitFor();
 // Force deterministic provider outage and verify UI never invents location.
 let geoCalls=0;
 await page.route('**/api/geo/geocode',route=>{
   geoCalls++;
   assert.equal(route.request().headers()['x-external-gis-consent'],'confirmed');
   return route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({status:'UNAVAILABLE',message:'QA09 Offline-Provider – Daten unbekannt'})});
 });
 await page.getByRole('button',{name:'Gebäudeanalyse starten'}).click();
 await page.getByText('Lokale Gebäudeanalyse ohne externe GIS-Abfrage. Standort bleibt UNKNOWN.',{exact:true}).waitFor();
 assert.equal(geoCalls,0,'No GIS request without consent');
 await page.getByRole('checkbox',{name:/Ich stimme der externen GIS-Abfrage zu/}).check();
 await page.getByRole('button',{name:'Gebäudeanalyse starten'}).click();
 await page.getByText('QA09 Offline-Provider – Daten unbekannt',{exact:true}).waitFor();
 assert.equal(geoCalls,1,'One GIS request after consent');
 await page.getByText(/Fehlende Geodaten werden strikt als UNKNOWN/).waitFor();
 await proof('building-offline');
 await page.unroute('**/api/geo/geocode');
 // Manual scanner transfer including invalid dimension rejection.
 await go('Smart Scanner');
 const scanName='QA09 Scanner Bauteil';
 await page.getByPlaceholder('z. B. Aluminium-Fassadenelement F-202').fill(scanName);
 const scanLength=field('Länge (m)');await scanLength.fill('0');
 await page.getByRole('button',{name:'Bestätigen & im Product Twin speichern'}).click();
 await page.getByText(/Bitte gültige positive Abmessungen/).waitFor();
 await scanLength.fill('6');await field('Höhe (m)').fill('4');await field('Öffnungsfläche (m²)').fill('2');
 await page.getByRole('button',{name:'Bestätigen & im Product Twin speichern'}).click();
 await page.getByText(/QA09 Scanner Bauteil.*nach menschlicher Bestätigung/).waitFor();
 await proof('scanner-manual-validation');
 await go('Product Twin');
 await page.getByRole('heading',{name:scanName,exact:true}).waitFor();
 const gross=page.locator('main').getByText('Bruttofläche',{exact:true}).locator('..');
 const net=page.locator('main').getByText('Nettofläche',{exact:true}).locator('..');
 assert.match(await gross.innerText(),/24\s*m²/);
 assert.match(await net.innerText(),/22\s*m²/);
 await field('Öffnungsfläche (m²)').fill('4');assert.match(await net.innerText(),/20\s*m²/);
 await proof('twin-quantity');

 // Design parity: test actual bundled fonts, honest missing-photo state and
 // responsive Product Twin without changing the existing workspace.
 await page.getByText('Kein Dokumentationsfoto hinterlegt',{exact:true}).waitFor();
 await page.getByText('Schematische Illustration – kein Bildnachweis und keine KI-Analyse.',{exact:true}).waitFor();
 const fonts=await page.evaluate(async()=>{
   await Promise.all([document.fonts.load('400 14px "Plus Jakarta Sans Variable"'),document.fonts.load('400 14px "JetBrains Mono Variable"')]);
   await document.fonts.ready;
   return [...document.fonts].filter(f=>f.status==='loaded').map(f=>f.family.replace(/"/g,''));
 });
 assert.ok(fonts.includes('Plus Jakarta Sans Variable'),'Bundled sans font must load');
 assert.ok(fonts.includes('JetBrains Mono Variable'),'Bundled mono font must load');
 for(const width of [390,768,1280,1525]){
   await page.setViewportSize({width,height:1000});
   await page.evaluate(()=>window.scrollTo(0,0));
   await page.getByRole('heading',{name:/03 · Product Twin/}).waitFor();
   const layout=await page.evaluate(()=>({viewport:innerWidth,document:document.documentElement.scrollWidth}));
   const sidebar=page.locator('aside').filter({has:page.getByRole('navigation',{name:'Hauptnavigation'})});
   const bounds=await sidebar.boundingBox(); assert.ok(bounds,'Sidebar exists');
   if(width<1024){
     assert.ok(bounds.x+bounds.width<=1,'Closed mobile sidebar must be outside viewport: '+JSON.stringify(bounds));
     await page.getByRole('button',{name:'Navigation öffnen'}).click();
     assert.ok(Math.abs((await sidebar.boundingBox()).x)<=1,'Open mobile sidebar must start at left edge');
     await page.getByRole('button',{name:'Menü schließen'}).click();
     assert.ok((await sidebar.boundingBox()).x+(await sidebar.boundingBox()).width<=1,'Mobile sidebar must close');
   }else{assert.ok(Math.abs(bounds.x)<=1,'Desktop sidebar must start at left edge: '+JSON.stringify(bounds));}
   await page.evaluate(()=>{if(document.activeElement instanceof HTMLElement)document.activeElement.blur();});
   assert.ok(layout.document<=layout.viewport+1,'Page overflow at '+width+': '+JSON.stringify(layout));
   const cols=await page.getByTestId('product-twin-fields').evaluate(el=>getComputedStyle(el).gridTemplateColumns.trim().split(/\s+/).length);
   assert.equal(cols,width>=1440?3:width>=640?2:1,'Product Twin field columns at '+width);
   await page.screenshot({path:'qa09-browser-evidence/design-twin-'+width+'.png',fullPage:true});
   console.log('PASS design Product Twin viewport '+width+' and bundled fonts');
 }
 await page.setViewportSize({width:1440,height:1000});

 await go('Material Intelligence');
 const query=page.getByPlaceholder(/Material suchen/);
 await query.fill('Aluminium');await page.getByRole('heading',{name:/Aluminium/}).first().waitFor();
 await query.clear();
 const register=page.locator('main section').filter({has:page.getByRole('heading',{name:'Material Evidence Register'})});
 await register.getByLabel('Nachweisart').selectOption('LAB');
 await register.getByLabel('Parameter',{exact:true}).fill('QA09 synthetischer Parameter');
 await register.getByLabel('Dokumentiertes Ergebnis / Abfallschlüssel').fill('Testwert – kein Laborbefund');
 await register.getByLabel('Probenreferenz / Materialschicht').fill('QA09 Probe');
 await register.getByLabel('Berichtsnummer / Nachweisquelle').fill('QA09 Fixture');
 await register.getByRole('button',{name:'Nachweis erfassen'}).click();
 await register.getByText(/QA09 synthetischer Parameter/).waitFor();
 await proof('material-evidence');
 await go('Data Trust Center');
 await page.getByRole('heading',{name:'Audit Trail (Änderungshistorie)'}).waitFor();
 await page.locator('main tr').filter({hasText:scanName}).first().waitFor();
 await proof('audit-trail');
 await go('Projekte');await projectRow.waitFor();
 const [jsonDownload]=await Promise.all([page.waitForEvent('download'),projectRow.locator('button[title="JSON exportieren"]').click()]);
 await jsonDownload.saveAs('qa09-browser-evidence/synthetic-project.json');
 const exported=JSON.parse(readFileSync('qa09-browser-evidence/synthetic-project.json','utf8'));
 assert.equal(exported.name,projectName);assert.equal(exported.isDemo,false);
 const comp=exported.components.find(c=>c.name===scanName);assert.ok(comp);assert.equal(comp.dimensions.openingAreaM2,4);
 assert.equal(exported.buildings[0].location.latitude,null);
 assert.equal(exported.buildings[0].location.geocodingStatus,'UNAVAILABLE');
 await projectRow.locator('button[title="Archivieren"]').click();
 await projectRow.getByText('ARCHIVED',{exact:true}).waitFor();
 await go('Dashboard');await page.getByRole('button',{name:'Archiv',exact:true}).click();
 await page.locator('main article').filter({hasText:projectName}).waitFor();
 await page.getByRole('button',{name:'Alle aktiven',exact:true}).click();
 assert.equal(await page.locator('main article').filter({hasText:projectName}).count(),0);
 await proof('dashboard-filter');
 await go('Projekte');await projectRow.getByRole('button',{name:'Reaktivieren'}).click();
 await projectRow.getByText('PREPARATION',{exact:true}).waitFor();
 await proof('project-lifecycle');
 await go('Einstellungen');
 await page.getByText('Lokal gespeichert',{exact:true}).waitFor();
 await page.getByRole('button',{name:'Sicherungen prüfen und laden'}).click();
 await page.getByText('Sicherungen geladen.',{exact:true}).waitFor();
 await page.getByTestId('backup-integrity').filter({hasText:/^VERIFIED$/}).first().waitFor();
 await proof('backup-list');
 await page.reload();await go('Projekte');await projectRow.waitFor();
 await projectRow.getByText('PREPARATION',{exact:true}).waitFor();
 console.log('PASS functional: persisted project lifecycle after reload');

 // Exact X/Y IHK fixtures in isolated server workspace; no real project data.
 const {register:registerTsx}=await import('tsx/esm/api');
 const unregisterTsx=registerTsx();
 const {createDemoSeed}=await import('../src/data/demoSeed.ts');
 unregisterTsx();
 const codes=['R1_KEEP','R2_REPAIR_REUSE','R3_REFURBISH','R4_REMANUFACTURE','R5_RECYCLE'];
 const titles=['Tragfähigkeit / Befestigung','Schadstoff-/Materialnachweis','Brandschutz / Systemnachweis'];
 for(const [id,p1,e1,p2,e2,total1,total2] of [['X',7000,5000,8500,5500,47000,56500],['Y',7200,4800,8700,5300,48000,57500]]){
   const fixture=createDemoSeed(),project=fixture.projects[0],component=project.components[0],building=project.buildings.find(b=>b.id===component.buildingId),template=project.scenarios[0];
   project.name='IHK SYNTHETIC '+id;project.isDemo=true;project.components=[component];project.buildings=[building];project.documents=[];project.decisions=[];project.inspectionTasks=[];
   component.name='IHK Fassade '+id;component.dimensions={lengthM:2,heightM:2,openingAreaM2:0,quantityCount:6,unitLabel:'Stk'};component.layers=[];component.photos=[];component.documentIds=[];component.observations={};component.hypotheses=[];component.technicalProofs=[];component.openInspectionRequirements=[];component.conditionRating='WORN';component.conditionNote='Oberflächenverschleiß, Dichtung gealtert';component.remainingServiceLifeYears=null;
   const item=(name,quantity,price)=>({id:name,category:'OTHER',label:name,quantity,unit:quantity===1?'pauschal':'Stk',unitPriceNetEur:price,status:price===null?'UNKNOWN':'USER_PROVIDED',sourceNote:'IHK synthetic net price'});
   project.scenarios=codes.map((code,i)=>({...template,id:'ihk-'+id+'-'+i,componentId:component.id,strategyCode:code,name:code,isCircular:true,isDemoAssumption:true,overallTechnicalStatus:'PASSED',technicalSummaryRationale:'Synthetic unverified status',technicalConstraints:[],requiredTests:[],missingDataSummary:[],availableDataSummary:['Synthetische Testdaten'],risks:[],costItems:i===1?[item('Elemente',6,p1),item('Nebenleistungen',1,e1)]:i===2?[item('Elemente',6,p2),item('Nebenleistungen',1,e2)]:[item('Kosten fehlen',6,null)],environmentalImpact:{preservedMaterialKg:null,avoidedPrimaryMaterialKg:null,expectedWasteKg:null,reusePotentialKg:null,recyclingMassKg:null,ghgEmissionsKgCo2e:null,systemBoundary:null,functionalEquivalenceNote:'',serviceLifeYears:null,status:'UNKNOWN',missingIndicators:['CO2','Materialbilanz']},annualMaintenanceEur:null,documentedResidualValueEur:null,documentedDurationDays:null,durationSource:''}));
   fixture.projects=[project];fixture.activeProjectId=project.id;fixture.activeBuildingId=building.id;fixture.activeComponentId=component.id;fixture.auditEvents=[];fixture.reports=[];
   await page.getByText('Lokal gespeichert',{exact:true}).waitFor();await page.goto('about:blank');
   const current=await (await fetch(base+'/api/workspace')).json();
   const put=await fetch(base+'/api/workspace',{method:'PUT',headers:{'Content-Type':'application/json','X-Workspace-Revision':current.revision},body:JSON.stringify(fixture)});assert.equal(put.status,200,await put.text());
   const context=await browser.newContext({viewport:{width:1440,height:1000},acceptDownloads:true});
   const xy=await context.newPage();const xyErrors=[];xy.on('pageerror',e=>xyErrors.push(e.message));
   try{
    await xy.route('**/*',route=>route.request().url().startsWith(base+'/')?route.continue():route.abort());
    await xy.goto(base);
    const n=xy.getByRole('navigation',{name:'Hauptnavigation'});
    const goXY=async label=>{await n.getByRole('button',{name:label,exact:true}).click();await xy.locator('main h1').first().waitFor({state:'visible'});};
    await goXY('Data Trust Center');
    const gaps=xy.getByTestId('facade-proof-gaps').locator('article').filter({hasText:'IHK Fassade '+id});
    await gaps.getByText('STOP · 3 kritische Nachweise offen').waitFor();
    for(const title of titles)await gaps.getByText(title+' · UNKNOWN',{exact:true}).waitFor();
    await xy.screenshot({path:'qa09-browser-evidence/ihk-'+id+'-gt06.png',fullPage:true});
    await goXY('Szenarienvergleich');
    const row=xy.getByRole('row').filter({hasText:'4. Welche Kosten entstehen?'});
    await row.waitFor();const costText=await row.innerText();
    for(const total of [total1,total2])assert.ok(costText.includes(total.toLocaleString('de-DE')+' € netto'),costText);
    assert.equal((costText.match(/UNKNOWN/g)||[]).length,3);
    await xy.screenshot({path:'qa09-browser-evidence/ihk-'+id+'-costs.png',fullPage:true});
    await goXY('Circular Decision Compass');
    await xy.getByRole('button',{name:'4. MCDA-Gewichtung'}).click();
    await xy.getByText('Keine endgültige MCDA-Rangfolge angezeigt (Schutz vor Scheinpräzision)').waitFor();
    const note='IHK '+id+' STOP – drei kritische Nachweise offen';
    await xy.getByPlaceholder('Begründung, offene Vorbehalte und nächste Prüfanforderungen festhalten…').fill(note);
    await xy.getByRole('button',{name:'Entscheidungssnapshot speichern'}).click();
    await xy.getByText(/Entscheidungs-Snapshot v\d+ im Decision Memory zur Prüfung gespeichert/).waitFor();
    await goXY('Decision Memory');
    const snap=xy.locator('article').filter({hasText:note});
    await snap.waitFor();await snap.getByText('PENDING_REVIEW',{exact:true}).waitFor();
    assert.equal(await snap.getByRole('button',{name:'Demo-Prüfstatus bestätigen'}).isEnabled(),false);
    for(const total of [total1,total2])assert.ok((await snap.innerText()).includes(total.toLocaleString('de-DE')+' €'));
    await xy.screenshot({path:'qa09-browser-evidence/ihk-'+id+'-memory.png',fullPage:true});
    await goXY('Reports');
    for(const [label,ext,signature] of [['PDF-Bericht herunterladen','pdf','%PDF-'],['Excel-Kalkulation (.xlsx)','xlsx','PK']]){
     const [download]=await Promise.all([xy.waitForEvent('download'),xy.getByRole('button',{name:label,exact:true}).click()]);
     const file='qa09-browser-evidence/ihk-'+id+'.'+ext;await download.saveAs(file);assert.equal(readFileSync(file).subarray(0,signature.length).toString(),signature);
    }
    await xy.getByText('Lokal gespeichert',{exact:true}).waitFor();await xy.reload();await goXY('Decision Memory');await xy.locator('article').filter({hasText:note}).waitFor();
    const saved=(await (await fetch(base+'/api/workspace')).json()).state.projects[0].decisions.find(d=>d.humanDecisionRationale===note);
    assert.ok(saved);assert.equal(saved.approval.decisionStatus,'PENDING_REVIEW');assert.ok(saved.consideredScenarios.every(s=>s.technicalStatus==='EXPERT_REVIEW_REQUIRED'));for(const title of titles)assert.ok(saved.expertChecks.includes(title));assert.deepEqual(saved.consideredScenarios.map(s=>s.totalNetCostEur),[null,total1,total2,null,null]);assert.deepEqual(xyErrors,[]);
    console.log('PASS IHK '+id+' browser: exact costs, UNKNOWN, MCDA gate, pending snapshot, PDF/XLSX file signatures, persisted snapshot');
   }finally{await context.close();}
   // Restore original page only to reuse the existing readiness assertion before next fixture.
   await page.goto(base);
 }

 assert.deepEqual(errors,[]);
 console.log('PASS MVP browser workflow: MCDA gate, pending snapshot, review comment gate, PDF/XLSX downloads, reload');
}finally{await browser?.close();server.kill('SIGTERM');await new Promise(resolve=>{if(server.exitCode!==null||server.signalCode!==null)resolve();else server.once('exit',resolve);});rmSync(dir,{recursive:true,force:true});}
