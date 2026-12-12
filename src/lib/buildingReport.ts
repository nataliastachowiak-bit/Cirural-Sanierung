import {withProjectFacadeProofGate,projectProofCounts} from './facadeProofGate';
import {applyWorkbookLayout} from './workbookLayout';
import * as XLSX from 'xlsx';
import type {Project,Building} from '../types/resourceloop';
import {buildingLabels,emptyBasis,evaluateBuildingDecision} from './buildingDecision';
import {aggregateBuildingScenario} from './buildingScenarios';
import {screenPollutants} from './pollutantRegister';
import {evaluateMcdaScenarios} from '../engine/calculations';
import {componentDecisions} from './reportSafety';
const v=(x:unknown):string|number=>typeof x==='number'&&Number.isFinite(x)?x:typeof x==='string'&&x.trim()?x:'UNKNOWN';
export function buildingReport(project:Project,building:Building){
 if(building.projectId!==project.id||!project.buildings.some(b=>b.id===building.id))throw Error('Invalid building scope');
 project=withProjectFacadeProofGate(project);
 const components=project.components.filter(c=>c.projectId===project.id&&c.buildingId===building.id);
 const plans=Object.fromEntries(Object.entries(building.scenarioPlans??{}).map(([k,p])=>[k,p.selection]));
 const bases=Object.fromEntries(Object.entries(building.scenarioPlans??{}).map(([k,p])=>[k,p.basis??emptyBasis]));
 // Review confirmations are session-only. Export must not recreate them.
 const decision=evaluateBuildingDecision(project,building.id,plans,bases,{},{},project.mcdaWeights);
 const variants=buildingLabels.map(name=>{
  const plan=building.scenarioPlans?.[name],basis=plan?.basis??emptyBasis;
  const a=aggregateBuildingScenario(project,building.id,plan?.selection??{},false,false);
  return {name,basis,savedAt:plan?.savedAt,knownPartialEur:a.knownPartialEur,selectedCount:a.selectedCount,componentCount:a.componentCount,issues:decision.rows.find(row=>row.name===name)?.issues??[],assignments:components.map(c=>({component:c.name,scenario:project.scenarios.find(s=>s.id===plan?.selection[c.id]&&s.projectId===project.id&&s.componentId===c.id)?.name??'UNKNOWN'}))};
 });
 const materials=components.flatMap(c=>c.layers.map(l=>({component:c.name,layer:l})));
 const evidence=components.flatMap(c=>(c.materialEvidence??[]).map(e=>({component:c.name,e})));
 const pollutants=components.flatMap(c=>screenPollutants(c).map(p=>({component:c.name,...p})));
 const checks=components.flatMap(c=>[...c.openInspectionRequirements.map(text=>({component:c.name,scenario:'Bauteil',text})),...project.scenarios.filter(s=>s.projectId===project.id&&s.componentId===c.id).flatMap(s=>s.requiredTests.map(text=>({component:c.name,scenario:s.name,text})) )]);
 const risks=[...building.climateRisks,...building.environmentalRisks];
 const mcda=components.map(c=>({component:c.name,result:evaluateMcdaScenarios(project.scenarios.filter(s=>s.projectId===project.id&&s.componentId===c.id),project.mcdaWeights)}));
 const history=components.flatMap(c=>componentDecisions(project,c.id).map(d=>({component:c.name,d})));
 return {variants,materials,evidence,pollutants,checks,risks,mcda,history};
}
export function appendBuildingSheets(wb:XLSX.WorkBook,project:Project,building:Building){
 const r=buildingReport(project,building);
 const proofs=projectProofCounts(project,building.id);
 const sheets:Record<string,(string|number)[][]>={
 'Gebaeudekontext':[['Projekt','Gebäude','Datenart','Status','Eindeutige offene Nachweise','Variantenbezogene Prüfanforderungen','Zählweise'],[project.name,building.name,project.isDemo?'DEMO':'REAL','Entscheidungsunterstützung – keine Fachfreigabe',proofs.unique,proofs.variantRequirements,'Ein Nachweis kann mehrere Varianten betreffen; Zuordnungen sind keine zusätzlichen Nachweise.']],
 'Gebaeudevarianten':[['Variante','Entwurfsstand','Zuordnung','Bekannte Teilsumme EUR','Restkosten EUR (Eingabe)','Restkostenquelle','Dauer Tage (Eingabe)','Zeitquelle','Funktion','Preisbasis','Umweltbilanzquelle','Rang','Offene Kriterien'],...r.variants.map(x=>[x.name,v(x.savedAt),x.selectedCount+'/'+x.componentCount,v(x.knownPartialEur),v(x.basis.residualNetEur),v(x.basis.residualSource),v(x.basis.durationDays),v(x.basis.durationSource),v(x.basis.functionalScope),v(x.basis.priceBasis),v(x.basis.environmentalCoverageSource),'GESPERRT – erneute Prüfung nötig',x.issues.join('; ')])],
 'Bauteilzuordnung':[['Gebäudevariante','Bauteil','Gewählte Variante'],...r.variants.flatMap(x=>x.assignments.map(a=>[x.name,a.component,a.scenario]))],
 'Materialkataster':[['Bauteil','Material','Dicke','Einheit','Dichte kg/m³','Dichtestatus'],...r.materials.map(({component,layer:l})=>[component,l.materialName,v(l.thicknessValue),l.thicknessUnit,v(l.densityKgM3),l.densityStatus])],
 'Materialnachweise':[['Bauteil','Art','Parameter','Ergebnis','Einheit','Quelle','Probe','Datum','Status'],...r.evidence.map(({component,e})=>[component,e.kind,e.parameter,e.result,e.unit,e.sourceRef,e.sampleRef,e.recordedAt,e.status])],
 'Schadstoffscreening':[['Bauteil','Stoffgruppe','Textindiz','Befund','Historischer Hinweis','Prüfung','Quelle'],...r.pollutants.map(p=>[p.component,p.name,p.matched?'JA':'KEIN TEXTINDIZ – keine Entwarnung',p.finding,p.historicalHint,p.check,v(p.sourceUrl)])],
 'Pruefplan':[['Bauteil','Variante','Prüfanforderung'],...r.checks.map(x=>[x.component,x.scenario,x.text])],
 'Umweltrisiken':[['Risiko','Klasse','Verfügbarkeit','Quelle','Prüfung'],...r.risks.map(x=>[x.label,x.hazardClass,x.availabilityStatus,x.sourceName,x.recommendedExpertCheck])],
 'MCDA Bauteile':[['Bauteil','Variante','Score','Rang','Sperrgründe'],...r.mcda.flatMap(m=>m.result.rows.map(x=>[m.component,x.name,m.result.canProduceFinalRanking?v(x.normalizedScore):'GESPERRT',v(x.rank),[...m.result.blockingReasons,...x.missingCriticalCriteria].join('; ')]))],
 'Entscheidungshistorie':[['Bauteil','Version','Datum','Entscheidung','Begründung','Status'],...r.history.map(({component,d})=>[component,d.version,d.decisionDate,d.humanDecisionStrategy,d.humanDecisionRationale,d.approval.decisionStatus])]
 };
 for(const [name,rows] of Object.entries(sheets)){const ws=XLSX.utils.aoa_to_sheet(rows);applyWorkbookLayout(ws,rows);XLSX.utils.book_append_sheet(wb,ws,name);}
 return wb;
}
