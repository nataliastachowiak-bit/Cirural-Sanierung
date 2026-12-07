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
 const field=(label)=>page.locator('main label').filter({hasText:new RegExp('^'+label.replace(/[.*+?^${}()|[\]\\]/g,'\\ assert.deepEqual(errors,[]);')+'
 console.log('PASS MVP browser workflow: MCDA gate, pending snapshot, review comment gate, PDF/XLSX downloads, reload');
}finally{await browser?.close();server.kill('SIGTERM');await new Promise(resolve=>{if(server.exitCode!==null||server.signalCode!==null)resolve();else server.once('exit',resolve);});rmSync(dir,{recursive:true,force:true});}
)}).locator('..').locator('input');
 const exactField=(label)=>page.locator('main label').filter({hasText:label}).filter({hasNot:page.locator('input')}).locator('..').locator('input');
 const proof=async(label)=>{await page.evaluate(()=>window.scrollTo(0,0));await page.screenshot({path:'qa09-browser-evidence/functional-'+label+'.png',fullPage:true});console.log('PASS functional: '+label);};
 // Existing DEMO component: scenario duplication changes the comparison table.
 await go('Szenarienvergleich');
 const duplicate=page.locator('main button[title="Szenario duplizieren"]');
 const before=await duplicate.count();assert.ok(before>0,'Expected at least one DEMO scenario');
 await duplicate.first().click();
 await page.locator('main').getByText(/\(Kopie\)/).first().waitFor();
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
 await page.route('**/api/geo/geocode',route=>route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({status:'UNAVAILABLE',message:'QA09 Offline-Provider – Daten unbekannt'})}));
 await page.getByRole('button',{name:'Gebäudeanalyse starten'}).click();
 await page.getByText('QA09 Offline-Provider – Daten unbekannt',{exact:true}).waitFor();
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
 await page.getByText('VERIFIED',{exact:true}).first().waitFor();
 await proof('backup-list');
 await page.reload();await go('Projekte');await projectRow.waitFor();
 await projectRow.getByText('PREPARATION',{exact:true}).waitFor();
 console.log('PASS functional: persisted project lifecycle after reload');
 assert.deepEqual(errors,[]);
 console.log('PASS MVP browser workflow: MCDA gate, pending snapshot, review comment gate, PDF/XLSX downloads, reload');
}finally{await browser?.close();server.kill('SIGTERM');await new Promise(resolve=>{if(server.exitCode!==null||server.signalCode!==null)resolve();else server.once('exit',resolve);});rmSync(dir,{recursive:true,force:true});}
