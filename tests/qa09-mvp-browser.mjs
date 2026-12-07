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
 assert.deepEqual(errors,[]);
 console.log('PASS MVP browser workflow: MCDA gate, pending snapshot, review comment gate, PDF/XLSX downloads, reload');
}finally{await browser?.close();server.kill('SIGTERM');await new Promise(resolve=>{if(server.exitCode!==null||server.signalCode!==null)resolve();else server.once('exit',resolve);});rmSync(dir,{recursive:true,force:true});}
