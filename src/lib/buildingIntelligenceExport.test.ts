import {describe,it,expect} from 'vitest';
import * as XLSX from 'xlsx';
import ExcelJS from 'exceljs';
import {serializeProfessionalWorkbook} from './professionalWorkbook';
import {buildRiskRegister} from './environmentalRegister';
import {createDemoSeed} from '../data/demoSeed';
import {buildingIntelligenceData,createBuildingIntelligenceWorkbook,createBuildingIntelligencePdf} from './buildingIntelligenceExport';
const seed=createDemoSeed().projects[0], original=seed.buildings[0], now='2026-12-12T10:00:00Z';
const b={...original,location:{...original.location,latitude:null,longitude:null,geocodingStatus:'UNAVAILABLE' as const},profile:{...original.profile,constructionYear:null,constructionYearUnknown:true,renovationHistoryNote:'=1+1'},climateRisks:original.climateRisks.map(r=>({...r,availabilityStatus:'UNAVAILABLE' as const,hazardClass:'LOW'}))};
const project={...seed,buildings:[b]};
describe('Building Intelligence standalone export',()=>{
 it('exports saved building only, without requiring components',()=>{const p={...project,components:[],scenarios:[]};expect(()=>buildingIntelligenceData(p,'foreign',now)).toThrow();expect(createBuildingIntelligenceWorkbook(p,b.id,now).SheetNames).toEqual(['Gebaeudeprofil','Pruefhinweise','Standortrisiken']);});
 it('preserves UNKNOWN and safe literal text in actual XLSX roundtrip',()=>{const wb=XLSX.read(XLSX.write(createBuildingIntelligenceWorkbook(project,b.id,now),{type:'array',bookType:'xlsx'}),{type:'array'});const rows=XLSX.utils.sheet_to_json(wb.Sheets.Gebaeudeprofil,{header:1}) as unknown[][];expect(rows.find(r=>r[0]==='Baujahr')?.[1]).toBe('UNKNOWN');expect(rows.find(r=>r[0]==='Breitengrad')?.[1]).toBe('UNKNOWN');const cell=Object.values(wb.Sheets.Gebaeudeprofil).find(c=>c?.v==='=1+1');expect(cell?.f).toBeUndefined();expect(cell?.v).toBe('=1+1');expect(buildingIntelligenceData(project,b.id,now).risks.slice(1).filter(r=>r[2]==='UNAVAILABLE').every(r=>r[1]==='UNKNOWN')).toBe(true);});
 it('creates a professionally formatted Excel export with frozen headers and wrapped content',async()=>{
  const bytes=await serializeProfessionalWorkbook(createBuildingIntelligenceWorkbook(project,b.id,now));
  const result=new ExcelJS.Workbook();await result.xlsx.load(bytes);
  const profile=result.getWorksheet('Gebaeudeprofil')!;
  const hints=result.getWorksheet('Pruefhinweise')!;
  expect(profile.views[0].state).toBe('frozen');
  expect(profile.getCell('A1').font.bold).toBe(true);
  expect(profile.getCell('A1').fill).toMatchObject({type:'pattern',fgColor:{argb:'FF063D2F'}});
  expect(hints.getCell('B2').alignment.wrapText).toBe(true);
  expect(result.getWorksheet('Standortrisiken')!.autoFilter).toBeDefined();
 });
 it('creates a PDF with demo marking, scope disclaimer and complete risk blocks across clean pages',()=>{
  const riskBuilding={...b,...buildRiskRegister(b.id,[],[],false,{city:'Bielefeld',stateRegion:'Nordrhein-Westfalen'})};
  const riskProject={...project,buildings:[riskBuilding]};
  expect(buildingIntelligenceData(riskProject,b.id,now).risks).toHaveLength(7);
  const pdf=createBuildingIntelligencePdf(riskProject,b.id,now);
  expect(pdf.output()).toContain('DEMO / TESTDATEN');
  expect(pdf.output()).toContain('UNKNOWN');
  expect(pdf.output()).toContain('Kein Gutachten');
  expect(pdf.getNumberOfPages()).toBeGreaterThan(1);
  // jsPDF stores pages at indices 1..n; index 0 is an unused slot.
  const pages=Array.from({length:pdf.getNumberOfPages()},(_,i)=>{
   const page=(pdf as unknown as {internal:{pages:string[][]}}).internal.pages[i+1];
   expect(Array.isArray(page)).toBe(true);
   return page.join(' ');
  });
  expect(pages[0]).not.toContain('3. Standort- und Umweltrisiken');
  const riskStart=pages.findIndex(p=>p.includes('3. Standort- und Umweltrisiken'));
  expect(riskStart).toBeGreaterThan(0);
  // Match PDF text operators for the risk heading, not mentions in other fields.
  for(const label of ['Flusshochwasser','Starkregen','Wetter und Klima','Geologie','Baugrund','Altlasten']){
   const containing=pages.map((p,i)=>({p,i})).filter(({p,i})=>i>=riskStart&&p.includes('('+label+') Tj'));
   expect(containing,label).toHaveLength(1);
   const p=containing[0].p;
   const start=p.indexOf('('+label+') Tj');
   const block=p.slice(start);
   for(const field of ['Gefahrenklasse:', 'Verf', 'Quelle:', 'Quellen-URL:', 'Datenstand:', 'Sanierungsrelevanz:', 'Fachpr'])expect(block,label+' / '+field).toContain(field);
   if(label==='Baugrund')expect(block.toLowerCase()).toContain('geotechnische untersuchung');
  }
 });
});
