import {withProjectFacadeProofGate,projectProofCounts} from './facadeProofGate';
import {jsPDF} from 'jspdf';
import type {Project,Building,Component} from '../types/resourceloop';
import {calculateComponentQuantities,calculateScenarioCosts,evaluateProjectDataQuality} from '../engine/calculations';
import {componentDecisions} from './reportSafety';
import {buildingReport} from './buildingReport';
export function createRenovationPdf(activeProject:Project,activeBuilding:Building,activeComponent?:Component){
 if(activeBuilding.projectId!==activeProject.id||!activeProject.buildings.some(b=>b.id===activeBuilding.id))throw Error('Invalid building scope');
 if(activeComponent&&(activeComponent.projectId!==activeProject.id||activeComponent.buildingId!==activeBuilding.id||!activeProject.components.some(c=>c.id===activeComponent.id)))throw Error('Invalid component scope');
 activeProject=withProjectFacadeProofGate(activeProject);
 const quantities=activeComponent?calculateComponentQuantities(activeComponent):null;
 const dq=evaluateProjectDataQuality(activeProject);
 const proofs=projectProofCounts(activeProject,activeBuilding.id);
 const scenarios=activeComponent?activeProject.scenarios.filter(s=>s.projectId===activeProject.id&&s.componentId===activeComponent.id):[];
 const decisionHistory=componentDecisions(activeProject,activeComponent?.id);
 const latestDecision=decisionHistory[0];
    const doc = new jsPDF({ unit: 'mm', format: 'a4' });
    let y=27;
    const pageHeader=()=>{
      doc.setFillColor(6,61,47);doc.rect(0,0,210,16,'F');
      doc.setFont('helvetica','bold');doc.setFontSize(11);doc.setTextColor(255);
      doc.text('RESOURCELOOP AI',16,10);
      doc.setFontSize(9);doc.text(activeProject.isDemo?'DEMO / TESTDATEN':'REAL / PROJEKTDATEN',194,10,{align:'right'});
      doc.setDrawColor(198,164,90);doc.setLineWidth(0.7);doc.line(16,19,194,19);
      doc.setTextColor(16,23,20);
    };
    const newPage=()=>{doc.addPage();pageHeader();y=27;};
    const addLine=(text:string,size=10,bold=false)=>{
      // Built-in Helvetica is not a full Unicode font. Normalize supported technical symbols.
      text=text.replace(/₂/g,'2').replace(/₃/g,'3').replace(/→/g,'->').replace(/≥/g,'>=').replace(/≤/g,'<=');
      const configure=()=>{doc.setFont('helvetica',bold?'bold':'normal');doc.setFontSize(size);doc.setTextColor(bold?6:16,bold?61:23,bold?47:20);};
      configure();
      const lines:string[]=doc.splitTextToSize(text,176);
      const step=Math.max(4.4,size*0.43);
      // Keep short headings and at least two subsequent body lines on the same page.
      if(bold&&y+lines.length*step+12>274){newPage();configure();}
      for(const line of lines){if(y+step>274){newPage();configure();}doc.text(line,16,y);y+=step;}
      y+=bold?3:2;
    };
    pageHeader();
    doc.setFillColor(247,245,239);doc.roundedRect(16,25,178,38,2,2,'F');
    y=35;
    addLine('Circular Renovation Report',18,true);
    addLine('Technik | Wirtschaftlichkeit | Umwelt | Entscheidung',10);
    addLine('Entscheidungsunterstuetzung – kein technisches Gutachten.',9);
    y=Math.max(y+5,70);
    addLine(`1. Executive Summary & 2. Projektbeschreibung`, 12, true);
    addLine(`Projekt: ${activeProject.name} (${activeProject.isDemo ? 'DEMO' : 'REAL'})`);
    addLine(`Status: ${activeProject.status} | Eigentümer: ${activeProject.ownerName}`);
    addLine(activeProject.description);
    y += 2;

    addLine(`3. Building Profile & 4. Standort- und Umweltdaten`, 12, true);
    addLine(
      `Gebäude: ${activeBuilding.name}, ${activeBuilding.location.street} ${activeBuilding.location.houseNumber}, ${activeBuilding.location.postalCode} ${activeBuilding.location.city}`
    );
    addLine(
      `Baujahr: ${activeBuilding.profile.constructionYear ?? 'UNBEKANNT'} | Baualtersklasse: ${activeBuilding.profile.buildingAgeClass}`
    );
    y += 2;

    addLine(`5. Klimarisiken`, 12, true);
    if(!activeBuilding.climateRisks.length&&!activeBuilding.environmentalRisks.length)addLine('UNKNOWN – keine Risikodaten verfügbar; keine Entwarnung.');
    [...activeBuilding.climateRisks,...activeBuilding.environmentalRisks].forEach((r) => {
      addLine(`- ${r.label}: Klasse=${r.hazardClass} (${r.availabilityStatus}, Quelle: ${r.sourceName}); Prüfung: ${r.recommendedExpertCheck}`);
    });
    y += 2;

    addLine(`6. Bauteilbestand & 7. Materialinformationen`, 12, true);
    if (activeComponent && quantities) {
      addLine(`Bauteil: ${activeComponent.name} (${activeComponent.category})`);
      addLine(
        `Bruttofläche: ${quantities.totalGrossAreaM2 ?? 'UNKNOWN'} m² | Nettofläche: ${
          quantities.totalNetAreaM2 ?? 'UNKNOWN'
        } m² | Masse: ${quantities.totalMassKg ?? 'UNKNOWN'} kg`
      );
      activeComponent.layers.forEach((l) => {
        addLine(`- Schicht: ${l.materialName} (${l.thicknessValue} ${l.thicknessUnit}, Dichte: ${l.densityKgM3 ?? 'UNKNOWN'} kg/m³)`);
      });
    }
    y += 2;

    for(const e of activeComponent?.materialEvidence??[]){addLine(`Nachweis ${e.kind}: ${e.parameter} = ${e.result} ${e.unit}; Quelle ${e.sourceRef}; Probe ${e.sampleRef}; Stand ${e.recordedAt}; Status ${e.status}`);}
    addLine(`8.–11. Technische, Wirtschaftliche & Umweltbewertung (5R-Vergleich)`, 12, true);
    scenarios.forEach((s) => {
      const c = calculateScenarioCosts(s);
      addLine(
        `- ${s.name}: Technik=${s.overallTechnicalStatus}, Kosten=${
          c.totalNetEur !== null ? `${c.totalNetEur.toLocaleString('de-DE')} EUR netto` : 'UNKNOWN'
        }, Erhalt=${s.environmentalImpact.preservedMaterialKg ?? 'UNKNOWN'} kg, CO2e=${
          s.environmentalImpact.ghgEmissionsKgCo2e ?? 'UNKNOWN'
        } kg`
      );
    });
    y += 2;

    addLine(`12.–14. Datenqualität, Lücken & Prüfanforderungen`, 12, true);
    addLine(
      `Vollständigkeit: ${dq.completenessPct} % | Dokumentierte Quellen: ${dq.documentedSourcesPct} %`
    );
    y += 2;

    addLine(`Gebäude: Eindeutige offene Nachweise: ${proofs.unique} | Variantenbezogene Prüfanforderungen: ${proofs.variantRequirements}`);
    addLine('Ein Nachweis kann mehrere Varianten betreffen; die zweite Zahl zählt Zuordnungen, nicht zusätzliche Nachweise.');
    for(const req of activeComponent?.openInspectionRequirements??[])addLine('Offene Bauteilprüfung: '+req);
    for(const scenario of scenarios)for(const req of scenario.requiredTests)addLine(scenario.name+': '+req);
    addLine(`15.–18. Empfehlung, Menschliche Entscheidung & Änderungshistorie`, 12, true);
    if (latestDecision) {
      addLine(`Menschliche Entscheidung (v${latestDecision.version}): ${latestDecision.humanDecisionStrategy}`);
      addLine(`Begründung: ${latestDecision.humanDecisionRationale}`);
      addLine(`Freigabestatus: ${latestDecision.approval.decisionStatus}`);
    } else {
      addLine('Noch kein Entscheidungssnapshot gespeichert.');
    }

    for(const d of decisionHistory)addLine(`Historie v${d.version} | ${d.decisionDate} | ${d.humanDecisionStrategy} | ${d.approval.decisionStatus}`);
    const report=buildingReport(activeProject,activeBuilding);
    addLine('Anhang A – Gebäudevarianten (gespeicherte Entwürfe)',12,true);
    addLine('Prüfbestätigungen werden nicht gespeichert. Keine exportierte Gebäude-MCDA-Rangfolge; erneute Prüfung erforderlich.');
    for(const x of report.variants){addLine(x.name,11,true);addLine(`Entwurf: ${x.savedAt??'UNKNOWN'}; Zuordnung ${x.selectedCount}/${x.componentCount}; bekannte Bauteil-Teilsumme ${x.knownPartialEur??'UNKNOWN'} EUR; Restkosten (Eingabe) ${x.basis.residualNetEur??'UNKNOWN'} EUR; Quelle ${x.basis.residualSource||'UNKNOWN'}; Dauer ${x.basis.durationDays??'UNKNOWN'} Tage; Zeitquelle ${x.basis.durationSource||'UNKNOWN'}; Funktion ${x.basis.functionalScope||'UNKNOWN'}; Preisbasis ${x.basis.priceBasis||'UNKNOWN'}; Umweltbilanzquelle ${x.basis.environmentalCoverageSource||'UNKNOWN'}`);for(const a of x.assignments)addLine(a.component+': '+a.scenario);addLine(x.issues.join('; '));}
    addLine('Anhang B – Material- und Schadstoffkataster des Gebäudes',12,true);
    for(const {component,layer:l} of report.materials)addLine(`${component}: ${l.materialName}; ${l.thicknessValue} ${l.thicknessUnit}; Dichte ${l.densityKgM3??'UNKNOWN'} kg/m³ (${l.densityStatus})`);
    for(const {component,e} of report.evidence)addLine(`${component}: ${e.kind} | ${e.parameter} | ${e.result} ${e.unit} | ${e.sourceRef} | ${e.sampleRef} | ${e.status}`);
    for(const p of report.pollutants)addLine(`${p.component}: ${p.name}; Befund UNKNOWN; ${p.matched?'Textindiz':'kein Textindiz – keine Entwarnung'}; ${p.historicalHint}; ${p.check}; ${p.sourceUrl??'Quelle offen'}`);
    addLine('Anhang C – Offene Prüfanforderungen',12,true);
    for(const x of report.checks)addLine(`${x.component} | ${x.scenario}: ${x.text}`);
    addLine('Anhang D – Bauteil-MCDA',12,true);
    for(const m of report.mcda){addLine(m.component,11,true);for(const row of m.result.rows)addLine(`${row.name}: ${m.result.canProduceFinalRanking&&row.rank!==null?'Rang '+row.rank+' / Score '+row.normalizedScore:'GESPERRT'}; ${[...m.result.blockingReasons,...row.missingCriticalCriteria].join('; ')}`);}

 const pages=doc.getNumberOfPages();
 for(let p=1;p<=pages;p++){doc.setPage(p);doc.setFont('helvetica','normal');doc.setFontSize(8);doc.setTextColor(80);doc.text('ResourceLoop AI | '+(activeProject.isDemo?'DEMO':'REAL')+' | '+p+'/'+pages,16,289);doc.setTextColor(0);}
 return doc;
}
