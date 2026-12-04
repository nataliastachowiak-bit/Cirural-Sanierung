import type {PriceRow} from './renovation';
export const SOURCES={
 asbest:'https://www.baua.de/DE/Themen/Chemikalien-Biostoffe/Gefahrstoffe/Informationsportal-Asbest/FAQ/Asbest-FAQ',
 trgs519:'https://www.baua.de/DE/Angebote/Regelwerk/TRGS/TRGS-519',
 gefstoff:'https://www.gesetze-im-internet.de/gefstoffv_2010/__5a.html',
 kmf:'https://www.baua.de/DE/Angebote/Regelwerk/TRGS/TRGS-521',
 pcb:'https://www.umweltbundesamt.de/publikationen/pcb-untersuchungen-in-innenraumen',
 pak:'https://www.umweltbundesamt.de/themen/chemikalien/chemikalien-reach/stoffe-das-uba-in-der-stoffregulierung/stoffgruppen/polyzyklische-aromatische-kohlenwasserstoffe-pak',
 hbcd:'https://eur-lex.europa.eu/eli/reg/2019/1021/oj/deu',
 wood:'https://www.umweltbundesamt.de/themen/chemikalien/persistente-organische-schadstoffe-pop/pentachlorphenol-seine-salze-ester-pcp',
 lead:'https://www.umweltbundesamt.de/umwelttipps-fuer-den-alltag/bleirohre-blei-im-trinkwasser-ist',
 avv:'https://www.gesetze-im-internet.de/avv/anlage.html',
 altholz:'https://www.gesetze-im-internet.de/altholzv/anhang_iii.html',
 pop:'https://www.gesetze-im-internet.de/pop-abfall-_berwv/__2.html',
 epd:'https://www.oekobaudat.de/anleitungen/softwareentwickler.html'
} as const;
export const HAZARDS={
 asbestos:{label:'Asbest',application:'Faserzement, Putze, Kleber, Spachtelmassen, Dichtungen',chemistry:'Faserförmige Silikatminerale; keine sichere visuelle Identifikation.',test:'Fachkundige Asbesterkundung und geeignete Materialanalytik durch qualifiziertes Labor.',source:SOURCES.asbest,code:'17 06 05* (asbesthaltige Baustoffe; nur bei zutreffendem Abfall)'},
 kmf:{label:'Alte Mineralwolle (KMF)',application:'Glas-/Steinwolle und technische Dämmung',chemistry:'Künstliche Mineralfasern; Biopersistenz und Produktnachweis relevant.',test:'Produkt- und Einbauhistorie; fachkundige Klärung nach TRGS 521, ggf. geeignete Laboranalytik.',source:SOURCES.kmf,code:'17 06 03* (gefährliche Dämmstoffe; alte Mineralwolle nach TRGS 521)'},
 pcb:{label:'PCB',application:'Historische Fugenmassen, Anstriche und elektrische Altgeräte',chemistry:'Polychlorierte Biphenyle; persistente organische Schadstoffe.',test:'Fachkundige Erkundung, geeignete Materialanalyse, bei Bedarf Raumluftbewertung.',source:SOURCES.pcb,code:'17 09 02* (Bau- und Abbruchabfälle mit PCB)'},
 pak:{label:'PAK',application:'Teerhaltige Kleber, Pappen, Abdichtungen, Altbeschichtungen',chemistry:'Polyzyklische aromatische Kohlenwasserstoffe; Gemisch mit variabler Zusammensetzung.',test:'Fachkundige Materialerkundung und Laboranalyse des relevanten PAK-Profils.',source:SOURCES.pak,code:'17 03 01* (kohlenteerhaltige Bitumengemische; nur falls passend)'},
 hbcd:{label:'HBCD / HBCDD',application:'EPS-/XPS-Dämmstoffe, historische Flammschutzmittel',chemistry:'Bromierter persistenter organischer Stoff; POP-Abfallrecht getrennt von AVV prüfen.',test:'Produktunterlagen und geeignete stoffbezogene Laboranalyse; POP-Regelwerk prüfen.',source:SOURCES.hbcd,code:'UNKNOWN – AVV und POP-Pflichten gesondert beurteilen'},
 lead:{label:'Blei / Schwermetalle',application:'Altanstriche, metallische Bauteile, historische Bleileitungen',chemistry:'Blei und seine Verbindungen; Gehalt und Expositionspfad sind maßgeblich.',test:'Fachkundige material- bzw. nutzungsspezifische Analyse; bei Trinkwasser zuständige Fachstelle.',source:SOURCES.lead,code:'UNKNOWN – Abfallherkunft und gefährliche Eigenschaften prüfen'},
 wood:{label:'Holzschutzmittel (PCP / Lindan)',application:'Historisch behandeltes Holz, Dach- und Tragkonstruktionen',chemistry:'Chlororganische Wirkstoffe; Zusammensetzung und Behandlung nicht visuell feststellbar.',test:'Fachkundige Erkundung und geeignete Stoffanalyse; AltholzV berücksichtigen.',source:SOURCES.wood,code:'17 02 04* nur bei zutreffendem gefährlich belastetem Holz; AltholzV separat'}
} as const;
export type HazardKey=keyof typeof HAZARDS;
export type HazardEvidence={hazard:HazardKey;scope:string;installationYear:number|null;yearSource:string;result:'UNKNOWN'|'DETECTED'|'NOT_DETECTED'|'INCONCLUSIVE';report:string;lab:string;date:string;method:string;finding:string;limit:string;wasteCode:string;wasteBasis:string;reviewer:string};
export type EpdEvidence={datasetId:string;version:string;source:string;date:string;validUntil:string;productScope:string;standard:'A1'|'A2';module:'A1-A3';indicator:'GWP-total'|'GWP';unit:'kg';factor:string;reviewer:string};
export type PhysicalEvidence={composition:string;density:string;conductivity:string;source:string;date:string};
export type CircularEvidence={route:'REUSE'|'RECYCLE'|'DISPOSAL'|'UNKNOWN';separation:string;condition:string;acceptance:string;hazardReview:string;reviewer:string;date:string};
export function validDate(s:string){if(typeof s!=='string')return false;const d=Date.parse(s+'T00:00:00Z');return /^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(d)&&new Date(d).toISOString().slice(0,10)===s;}
export function pastDate(s:string){return validDate(s)&&Date.parse(s+'T00:00:00Z')<=Date.now();}
const present=(...s:string[])=>s.every(x=>typeof x==='string'&&x.trim().length>0);
export function yearHint(h:HazardKey,year:number|null,source:string,buildingYear:number|null){
 const y=year!==null&&Number.isInteger(year)&&year>=1500&&year<=new Date().getFullYear()&&present(source)?year:null;
 const prefix=y===null?'Einbaujahr nicht belegt; Baujahr '+(buildingYear??'UNKNOWN')+' ist nur Kontext. ':'Dokumentiertes Einbaujahr '+y+'. ';
 if(h==='asbestos')return prefix+(y===null||y<=1993?'Asbestverdacht abklären; 1993 genauer Stichtag erforderlich.':'Keine Freigabe aus Einbaujahr; vollständige Erneuerung und Historie prüfen.')+' Baujahr 1993–1996: Informationspflicht nach § 5a GefStoffV beachten.';
 if(h==='kmf')return prefix+(y===null?'Alte Mineralwolle nicht ausgeschlossen.':y<1996?'Bei Mineralwolle vor 1996 grundsätzlich alte Mineralwolle annehmen.':y<=2000?'Übergangszeit bis 1.6.2000: Produkt- und Datumsnachweis erforderlich.':'Produktnachweis prüfen; Jahr allein ist kein Freigabebeleg.');
 return prefix+'Historische Anwendung und Produkt-/Schichtnachweise prüfen; keine Altersgrenze als Entwarnung.';
}
export function labDocumented(e:HazardEvidence){return !!e&&Object.prototype.hasOwnProperty.call(HAZARDS,e.hazard)&&['DETECTED','NOT_DETECTED','INCONCLUSIVE'].includes(e.result)&&present(e.scope,e.report,e.lab,e.method,e.finding)&&pastDate(e.date)&&(e.result!=='NOT_DETECTED'||present(e.limit));}
export function wasteDocumented(e:HazardEvidence){return !!e&&typeof e.wasteCode==='string'&&/^\d{2} \d{2} \d{2}\*?$/.test(e.wasteCode.trim())&&present(e.scope,e.wasteBasis,e.reviewer)&&labDocumented(e)&&e.result!=='INCONCLUSIVE';}
export function finiteNumber(s:string){if(typeof s!=='string'||!s.trim()||!/^[-+]?\d+(?:[.,]\d+)?(?:e[-+]?\d+)?$/i.test(s.trim()))return null;const n=Number(s.replace(',','.'));return Number.isFinite(n)?n:null;}
export function validPhysical(e:PhysicalEvidence){if(!e||![e.density,e.conductivity,e.composition].every(x=>typeof x==='string'))return false;const d=finiteNumber(e.density),k=finiteNumber(e.conductivity);return present(e.source)&&pastDate(e.date)&&(!e.density.trim()||d!==null&&d>0)&&(!e.conductivity.trim()||k!==null&&k>0)&&!!(e.composition.trim()||e.density.trim()||e.conductivity.trim());}
export function validEpd(e:EpdEvidence|undefined){return !!e&&present(e.datasetId,e.version,e.source,e.productScope,e.reviewer)&&pastDate(e.date)&&validDate(e.validUntil)&&e.validUntil>=new Date().toISOString().slice(0,10)&&e.module==='A1-A3'&&e.unit==='kg'&&((e.standard==='A2'&&e.indicator==='GWP-total')||(e.standard==='A1'&&e.indicator==='GWP'))&&finiteNumber(e.factor)!==null;}
export function epdFactor(e:EpdEvidence|undefined){return validEpd(e)?finiteNumber(e!.factor):null;}
export function circularDocumented(e:CircularEvidence|undefined){return !!e&&['REUSE','RECYCLE','DISPOSAL'].includes(e.route)&&present(e.separation,e.condition,e.acceptance,e.hazardReview,e.reviewer)&&pastDate(e.date);}
export function hazardCostRows(h:HazardKey,scope:string):PriceRow[]{return [{id:'qa05-'+h+'-'+encodeURIComponent(scope),category:'TESTING',label:HAZARDS[h].label+' – fachkundige Erkundung / Labor ('+scope+')',unit:'Psch',quantity:'',price:'',source:'',date:'',region:'',uncertainty:''}];}
export function appendHazardCosts(rows:PriceRow[],h:HazardKey,scope:string){const ids=new Set(rows.map(r=>r.id));return [...rows,...hazardCostRows(h,scope).filter(r=>!ids.has(r.id))];}

// Scope is part of the evidence identity; a negative report for one layer never replaces another.
export function hazardEvidenceKey(e:Pick<HazardEvidence,'hazard'|'scope'>){return e.hazard+'|'+e.scope.trim().toLowerCase().replace(/\s+/g,' ');}
export function upsertHazardEvidence(rows:HazardEvidence[],e:HazardEvidence){const key=hazardEvidenceKey(e);return [...rows.filter(row=>hazardEvidenceKey(row)!==key),e];}
