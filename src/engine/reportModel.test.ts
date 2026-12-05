import {describe,it,expect} from 'vitest';
import {createDemoSeed} from '../data/demoSeed';
import {createReport,createBuildingVersion,currentDecision,contextSignature} from './reportModel';
import {createReportWorkbook,createReportPdf} from './reportExport';
import {defaultCommon,emptyVariant} from './buildingDecision';
import {emptyFinance} from './economics';
import {siteKey} from './siteRisk';
import * as XLSX from 'xlsx';
const date='2026-12-02T08:00:00Z';
function fixture(){const state=createDemoSeed();const p=state.projects[0],b=p.buildings[0];return {state,p,b};}
function draft(){return {common:{...defaultCommon},variants:Array.from({length:4},()=>emptyVariant())};}
describe('QA08 report and version integrity',()=>{
 it('scopes report to one building and retains mode and all chapters',()=>{const {state,p,b}=fixture();const foreign={...p.components[0],id:'foreign',buildingId:'other',name:'FOREIGN_SENTINEL'};p.components.push(foreign);const r=createReport(state,p,b,'r',date);expect(r.tables).toHaveLength(24);expect(r.mode).toBe('DEMO');expect(JSON.stringify(r)).not.toContain('FOREIGN_SENTINEL');});
 it('preserves UNKNOWN and excludes legacy unsaved comparisons',()=>{const {state,p,b}=fixture();b.buildingDecision={site:siteKey(b.location),draft:draft()};const r=createReport(state,p,b,'r',date);expect(r.tables.find(t=>t.name==='MCDA')?.rows[0][0]).toBe('Keine Rangfolge');expect(r.tables.find(t=>t.name==='Schadstoffkataster')?.rows.some(x=>x.includes('UNKNOWN'))).toBe(true);});
 it('creates detached versioned snapshots with predecessor and residual costs',()=>{const {p,b}=fixture();const d=draft(),extras=[[],[],[],[]];const v=createBuildingVersion(p,b,d,extras,'test','OFFEN','','v1',date);b.buildingDecisionHistory=[v];d.common.area='42';const w=createBuildingVersion(p,b,d,extras,'test','OFFEN','','v2',date);expect(v.draft.common.area).toBe('');expect(w.version).toBe(2);expect(w.parentId).toBe('v1');expect(w.extras).toHaveLength(4);});
 it('blocks stale location and changed saved budget',()=>{const {p,b}=fixture();b.buildingDecision={site:siteKey(b.location),draft:draft(),extras:[[],[],[],[]],context:contextSignature(b)};expect(currentDecision(p,b)?.contextCurrent).toBe(true);b.profile.buildingUsage+=' changed';expect(currentDecision(p,b)?.contextCurrent).toBe(false);expect(currentDecision(p,b)?.rank.winner).toBeNull();b.location.houseNumber+='x';expect(currentDecision(p,b)).toBeNull();});
 it('separates saved budgets from aggregated results',()=>{const {state,p,b}=fixture();b.reportBudgets={site:siteKey(b.location),date,scope:'test',components:{},building:[{name:'fixture',rows:[],inputs:emptyFinance}]};const r=createReport(state,p,b,'r',date);expect(r.tables.find(t=>t.name==='Kostenkennzahlen')?.rows).toHaveLength(1);expect(r.tables.find(t=>t.name==='Gebäudevarianten')?.rows[0][0]).toContain('UNKNOWN');});
 it('round-trips an XLSX with safe text and explicit UNKNOWN',()=>{const {state,p,b}=fixture();const r=createReport(state,p,b,'r',date);r.tables.push({name:'Fixture',title:'Fixture',headers:['A','B'],rows:[['=1+1',null]]});const wb=XLSX.read(XLSX.write(createReportWorkbook(r),{type:'array',bookType:'xlsx'}),{type:'array'});expect(wb.SheetNames).toHaveLength(25);expect(wb.Sheets.Fixture.A2.t).toBe('s');expect(wb.Sheets.Fixture.A2.f).toBeUndefined();expect(wb.Sheets.Fixture.B2.v).toBe('UNKNOWN');});
 it('generates PDF bytes and paginates long records',()=>{const {state,p,b}=fixture();const r=createReport(state,p,b,'r',date);r.tables.push({name:'Long',title:'Long',headers:['Feld','Wert'],rows:[['Evidence','long evidence '.repeat(4000)]]});const pdf=createReportPdf(r);expect(pdf.getNumberOfPages()).toBeGreaterThan(2);expect(new Uint8Array(pdf.output('arraybuffer')).slice(0,4)).toEqual(new Uint8Array([37,80,68,70]));});
 it('report is a detached snapshot and QA evidence is historical',()=>{const {state,p,b}=fixture();const r=createReport(state,p,b,'r',date);p.name='changed';expect(r.projectName).not.toBe('changed');expect(r.tables.find(t=>t.name==='QA Nachweise')?.rows.at(-1)?.[1]).toBe(89);});
});

describe('QA08 regression: scoped evidence and cost verdicts',()=>{
 it('exports all investigation scopes without using one negative result as a blanket clearance',()=>{
 const {state,p,b}=fixture(),c=p.components[0];
 const base={hazard:'asbestos' as const,scope:'Fassade',installationYear:null,yearSource:'',result:'UNKNOWN' as const,report:'',lab:'',date:'',method:'',finding:'',limit:'',wasteCode:'',wasteBasis:'',reviewer:''};
 c.hazardEvidence=[base,{...base,scope:'Innenwand'}];
 const r=createReport(state,p,b,'r',date);
 const rows=r.tables.find(t=>t.name==='Schadstoffkataster')!.rows.filter(x=>x[0]===c.id&&['Fassade','Innenwand'].includes(String(x[3])));
 expect(rows.map(x=>x[3])).toEqual(['Fassade','Innenwand']);expect(rows.map(x=>x[8])).toEqual(['UNKNOWN','UNKNOWN']);
 const wb=createReportWorkbook(r);const cells=XLSX.utils.sheet_to_json(wb.Sheets.Schadstoffkataster,{header:1}) as unknown[][];
 expect(cells.filter(x=>x[0]===c.id&&['Fassade','Innenwand'].includes(String(x[3])))).toHaveLength(2);
 });
 it('exports duplicate cost lines as UNKNOWN rather than a supported price verdict',()=>{
 const {state,p,b}=fixture(),s=p.scenarios.find(x=>x.componentId===p.components[0].id)!;
 const item=s.costItems[0];s.costItems=[item,{...item}];
 const r=createReport(state,p,b,'r',date),rows=r.tables.find(t=>t.name==='Kostenpositionen')!.rows.filter(x=>x[1]===s.id);
 expect(rows).toHaveLength(2);expect(rows.every(x=>x[9]===null&&x[15]==='UNKNOWN')).toBe(true);
 });
});
