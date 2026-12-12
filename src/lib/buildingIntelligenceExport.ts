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
 const definitions:[string,Rows,number[]][]=[
  ['Gebaeudeprofil',d.profile,[34,62]],
  ['Pruefhinweise',d.hints,[34,88]],
  ['Standortrisiken',d.risks,[24,20,28,42,38,22,24,38,56]],
 ];
 for(const [name,rows,widths] of definitions){
  const ws=XLSX.utils.aoa_to_sheet(rows);
  ws['!cols']=widths.map(w=>({wch:w}));
  ws['!autofilter']={ref:ws['!ref']!};
  XLSX.utils.book_append_sheet(wb,ws,name);
 }return wb;
}

export function createBuildingIntelligencePdf(project:Project,buildingId:string,exportedAt:string){
 const d=buildingIntelligenceData(project,buildingId,exportedAt);
 const doc=new jsPDF({unit:'mm',format:'a4'});
 const pageLeft=15,pageRight=195,pageBottom=276,lineHeight=4.8;
 let y=27;
 const header=()=>{
  doc.setFillColor(6,61,47);doc.rect(0,0,210,16,'F');
  doc.setFont('helvetica','bold');doc.setFontSize(10);doc.setTextColor(255,255,255);
  doc.text('RESOURCELOOP AI',pageLeft,10);
  doc.text(project.isDemo?'DEMO / TESTDATEN':'REAL / PROJEKTDATEN',pageRight,10,{align:'right'});
 };
 const newPage=()=>{doc.addPage();header();y=27;};
 const normalized=(t:string)=>t.replace(/₂/g,'2').replace(/→/g,'->');
 const split=(t:string,bold:boolean,size:number)=>{
  doc.setFont('helvetica',bold?'bold':'normal');doc.setFontSize(size);
  return doc.splitTextToSize(normalized(t),pageRight-pageLeft) as string[];
 };
 const write=(t:string,bold=false,size=10,after=1)=>{
  const lines=split(t,bold,size),height=lines.length*lineHeight;
  if(y+height+after>pageBottom)newPage();
  doc.setFont('helvetica',bold?'bold':'normal');doc.setFontSize(size);doc.setTextColor(16,23,20);
  for(const text of lines){doc.text(text,pageLeft,y);y+=lineHeight;}
  y+=after;
 };
 const section=(title:string)=>write(title,true,12,2);
 header();
 write('Building Intelligence – Standortbericht',true,15,2);
 write(disclaimer,false,9,3);
 section('1. Gebäudeprofil und GIS');
 for(const row of d.profile.slice(1))write(String(row[0])+': '+String(row[1]),false,9,0.8);
 section('2. Materialien, Risiken und Datenlücken – Hinweise');
 for(const row of d.hints.slice(1))write(String(row[0])+': '+String(row[1]),false,9,0.8);

 // Start risk evidence on a clean page. Keep every risk record together.
 newPage();
 section('3. Standort- und Umweltrisiken');
 const riskHeaders=d.risks[0];
 const riskRows=d.risks.slice(1);
 for(let index=0;index<riskRows.length;index++){
  if(index>0&&index%4===0)newPage();
  const row=riskRows[index];
  const items:[string,boolean,number,number][]=[
   [String(row[0]),true,11,1.2],
   ...row.slice(1).map((v,i)=>[String(riskHeaders[i+1])+': '+String(v),false,8.7,0.4] as [string,boolean,number,number])
  ];
  const measured=items.map(([t,bold,size,after])=>({lines:split(t,bold,size),bold,size,after}));
  const blockHeight=measured.reduce((sum,item)=>sum+item.lines.length*lineHeight+item.after,0)+3;
  if(y+blockHeight>pageBottom)newPage();
  for(const item of measured){
   doc.setFont('helvetica',item.bold?'bold':'normal');doc.setFontSize(item.size);doc.setTextColor(16,23,20);
   for(const text of item.lines){doc.text(text,pageLeft,y);y+=lineHeight;}
   y+=item.after;
  }
  doc.setDrawColor(198,164,90);doc.setLineWidth(0.25);doc.line(pageLeft,y,pageRight,y);y+=3;
 }
 const pages=doc.getNumberOfPages();
 for(let i=1;i<=pages;i++){
  doc.setPage(i);doc.setFont('helvetica','normal');doc.setFontSize(8);doc.setTextColor(95,105,99);
  doc.text('ResourceLoop AI | '+i+'/'+pages,pageLeft,289);
 }
 return doc;
}
