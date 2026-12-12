import * as XLSX from 'xlsx';
import {jsPDF} from 'jspdf';
import type {Project,Building} from '../types/resourceloop';

type Cell=string|number;
type Rows=Cell[][];
const value=(v:unknown):Cell=>typeof v==='number'&&Number.isFinite(v)?v:typeof v==='string'&&v.trim()?v:'UNKNOWN';
const disclaimer='Vorbereitende Gebäude- und Standortanalyse. Kein Gutachten, keine Schadstoffentwarnung oder technische Freigabe.';

export function buildingIntelligenceData(project:Project,buildingId:string,exportedAt:string){
 const b=project.buildings.find(x=>x.id===buildingId&&x.projectId===project.id);
 if(!b)throw Error('Invalid building scope');
 const {location:l,profile:p,geometry:g,gisLayersSnapshot:gis}=b;
 const profile:Rows=[['Merkmal','Gespeicherter Wert'],
 ['Projekt',project.name],['Gebäude',b.name],['Datenart',project.isDemo?'DEMO / TESTDATEN':'REAL / PROJEKTDATEN'],['Export UTC',exportedAt],['Geltungsbereich',disclaimer],
 ['Adresse',value([l.street,l.houseNumber,l.postalCode,l.city,l.country].filter(Boolean).join(' '))],['Bundesland',value(l.stateRegion)],['Breitengrad',value(l.latitude)],['Längengrad',value(l.longitude)],['Geokodierungsstatus',l.geocodingStatus],['Geokodierungsquelle',value(l.geocodingSource)],['GIS zuletzt geprüft',value(gis?.lastCheckedAt)],
 ['OSM Gebäude',gis?(gis.osmBuildingFound?'Gefunden':'Nicht bestätigt / keine Entwarnung'):'UNKNOWN'],
 ['Baujahr',p.constructionYearUnknown?'UNKNOWN':value(p.constructionYear)],['Baualtersklasse',value(p.buildingAgeClass)],['Gebäudetyp',value(p.buildingType)],['Nutzung',value(p.buildingUsage)],['Grundfläche m²',value(g.footprintAreaM2)],['Geschosse',value(g.floorsCount)],['Höhe m',value(g.buildingHeightM)],['Dachform',value(g.roofShape)],['Geometriestatus',g.status],['Geometriequelle',value(g.sourceLabel)],['Bekannte Konstruktion',value(p.knownConstructionType.value)],['Konstruktionsnachweis',p.knownConstructionType.status],['Sanierungshistorie',value(p.renovationHistoryNote)]];
 const hints:Rows=[['Kategorie','Hinweis (kein Befund)']];
 for(const [label,items] of [['Typische Materialien (Hypothese)',p.typicalAgeMaterials],['Energetische Schwachstellen (Hinweis)',p.potentialEnergyWeaknesses],['Gefahrstoff-Prüfhinweis',p.potentialPollutantHints],['Datenlücke',p.renovationDataGaps],['GIS-Umfeld',gis?.nearbyFeatures??[]]] as [string,string[]][]){
  if(!items.length)hints.push([label,'UNKNOWN – nicht dokumentiert']);
  else for(const item of items)hints.push([label,value(item)]);
 }
 const risks:Rows=[['Risiko','Gefahrenklasse','Verfügbarkeit','Quelle','Quellen-URL','Datenstand','Auflösung','Sanierungsrelevanz','Fachprüfung']];
 for(const r of [...b.climateRisks,...b.environmentalRisks])risks.push([r.label,r.availabilityStatus==='AVAILABLE'?value(r.hazardClass):'UNKNOWN',r.availabilityStatus,value(r.sourceName),value(r.sourceUrl),value(r.dataDate),value(r.spatialResolution),value(r.renovationRelevance),value(r.recommendedExpertCheck)]);
 if(risks.length===1)risks.push(['Keine Risikodaten','UNKNOWN','UNAVAILABLE','UNKNOWN','UNKNOWN','UNKNOWN','UNKNOWN','Keine Entwarnung','Fachprüfung erforderlich']);
 return {profile,hints,risks};
}

export function createBuildingIntelligenceWorkbook(project:Project,buildingId:string,exportedAt:string){
 const d=buildingIntelligenceData(project,buildingId,exportedAt);const wb=XLSX.utils.book_new();
 for(const [name,rows] of [['Gebaeudeprofil',d.profile],['Pruefhinweise',d.hints],['Standortrisiken',d.risks]] as [string,Rows][]){
  const ws=XLSX.utils.aoa_to_sheet(rows);ws['!cols']=rows[0].map((_,i)=>({wch:i===0?36: i===1?52:38}));ws['!autofilter']={ref:ws['!ref']!};XLSX.utils.book_append_sheet(wb,ws,name);
 }return wb;
}

export function createBuildingIntelligencePdf(project:Project,buildingId:string,exportedAt:string){
 const d=buildingIntelligenceData(project,buildingId,exportedAt);const doc=new jsPDF({unit:'mm',format:'a4'});let y=27;
 const header=()=>{doc.setFillColor(6,61,47);doc.rect(0,0,210,16,'F');doc.setFont('helvetica','bold');doc.setFontSize(10);doc.setTextColor(255);doc.text('RESOURCELOOP AI',15,10);doc.text(project.isDemo?'DEMO / TESTDATEN':'REAL / PROJEKTDATEN',195,10,{align:'right'});};
 const line=(t:string,bold=false)=>{const setup=()=>{doc.setFont('helvetica',bold?'bold':'normal');doc.setFontSize(bold?13:10);doc.setTextColor(16,23,20);};setup();const lines:string[]=doc.splitTextToSize(t.replace(/₂/g,'2').replace(/→/g,'->'),180);if(bold&&y+lines.length*5+12>276){doc.addPage();header();y=27;setup();}for(const text of lines){if(y>276){doc.addPage();header();y=27;setup();}doc.text(text,15,y);y+=5;}y+=bold?3:1;};
 header();line('Building Intelligence – Standortbericht',true);line(disclaimer);
 line('1. Gebäudeprofil und GIS',true);for(const row of d.profile.slice(1))line(row.join(': '));
 line('2. Materialien, Risiken und Datenlücken – Hinweise',true);for(const row of d.hints.slice(1))line(row.join(': '));
 line('3. Standort- und Umweltrisiken',true);for(const row of d.risks.slice(1)){line(String(row[0]),true);row.slice(1).forEach((v,i)=>line(d.risks[0][i+1]+': '+v));}
 const pages=doc.getNumberOfPages();for(let i=1;i<=pages;i++){doc.setPage(i);doc.setFont('helvetica','normal');doc.setFontSize(8);doc.setTextColor(80);doc.text('ResourceLoop AI | '+i+'/'+pages,15,289);}return doc;
}
