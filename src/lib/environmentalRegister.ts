import type { RiskItem, GeoLocation } from '../types/resourceloop';

type Entry = Pick<RiskItem, 'category' | 'label' | 'sourceName' | 'sourceUrl' | 'renovationRelevance' | 'recommendedExpertCheck'>;
const nrwGeologyUrl='https://data.gov.de/suche/daten/is-gk-50-ds-informationssystem-geologische-karte-von-nordrhein-westfalen-1-50-000-datensatz4c421';
const dwdClimateUrl='https://opendata.dwd.de/climate_environment/CDC/';
const bielefeldHeavyRainUrl='https://bielefeld01.de/md/WMS/starkregengefahren?FORMAT=HTML_WMS';
const bielefeldAltlastenUrl='https://service.bielefeld.de/detail/-/vr-bis-detail/dienstleistung/7264774/show';
const federalAltlastenUrl='https://verwaltung.bund.de/leistungsverzeichnis/de/leistung/99020001023000';
const nrwFloodUrl='https://www.hochwasserkarten.nrw.de/';
const nrwHeavyRainUrl='https://geoportal.de/Info/tk_04-starkregengefahrenhinweise-nrw';

function sourceEntries(location?:Pick<GeoLocation,'city'|'stateRegion'>){
 const city=(location?.city??'').toLocaleLowerCase('de-DE');
 const region=(location?.stateRegion??'').toLocaleLowerCase('de-DE');
 const isBielefeld=city.includes('bielefeld');
 const isNrw=isBielefeld||region.includes('nordrhein-westfalen')||region==='nrw';
 const climate:Entry[]=[
  {category:'RIVER_FLOOD',label:'Flusshochwasser',sourceName:isNrw?'Hochwassergefahrenkarten NRW · WMS/WFS':'Zuständige Landes-Hochwassergefahrenkarte',sourceUrl:isNrw?nrwFloodUrl:undefined,renovationRelevance:'Keller, Erdgeschoss und Fluchtwege',recommendedExpertCheck:'Standortbezogene Hochwasserkarte und Schutzkonzept prüfen.'},
  {category:'HEAVY_RAIN',label:'Starkregen',sourceName:isBielefeld?'Stadt Bielefeld · Starkregengefahrenkarten (WMS; Modell 2019, Layer-Metadaten 06.10.2021)':'Kommunale Starkregenkarte / BKG-Hinweiskarte',sourceUrl:isBielefeld?bielefeldHeavyRainUrl:isNrw?nrwHeavyRainUrl:undefined,renovationRelevance:'Entwässerung und Rückstauschutz',recommendedExpertCheck:'Überflutungstiefen und Fließwege fachlich prüfen; Modellstand und Szenario dokumentieren.'},
  {category:'WEATHER_CLIMATE',label:'Wetter und Klima',sourceName:'DWD Climate Data Center · offene Klimadaten',sourceUrl:dwdClimateUrl,renovationRelevance:'Witterungsbeanspruchung, Feuchte und Hitze',recommendedExpertCheck:'Relevante Klimazeiträume, Stationen und Bemessungsdaten prüfen.'}
 ];
 const environmental:Entry[]=[
  {category:'GEOLOGY',label:'Geologie',sourceName:isNrw?'Geologischer Dienst NRW · IS GK 50 (Abdeckung nicht flächendeckend)':'Zuständiger geologischer Landesdienst',sourceUrl:isNrw?nrwGeologyUrl:undefined,renovationRelevance:'Geologischer Untergrund',recommendedExpertCheck:'Geologische Karte und standortbezogene Daten fachlich auswerten; Maßstab und Abdeckung berücksichtigen.'},
  {category:'GROUND_CONDITIONS',label:'Baugrund',sourceName:isNrw?'Geologischer Dienst NRW · Übersichtsdaten; kein Baugrundgutachten':'Geologischer Landesdienst / Baugrundgutachten',sourceUrl:isNrw?nrwGeologyUrl:undefined,renovationRelevance:'Gründung, Setzungen und Tragfähigkeit',recommendedExpertCheck:'Geologische Übersicht ersetzt kein Baugrundgutachten; bei relevanten Eingriffen geotechnische Untersuchung veranlassen.'},
  {category:'CONTAMINATED_SITES',label:'Altlasten',sourceName:isBielefeld?'Stadt Bielefeld · Altlastenkataster / Auskunft Umweltamt':'Zuständige Bodenschutzbehörde · Altlastenauskunft',sourceUrl:isBielefeld?bielefeldAltlastenUrl:federalAltlastenUrl,renovationRelevance:'Bodeneingriffe und Entsorgungsplanung',recommendedExpertCheck:isBielefeld?'Grundstücksbezogene Auskunft beim Umweltamt einholen; detaillierte Unterlagen können Eigentumsnachweis oder Vollmacht erfordern.':'Behördliche Auskunft und bei Bedarf Beprobung einholen.'}
 ];
 return {climate,environmental};
}
export function sameRiskLocation(a: GeoLocation,b: GeoLocation): boolean {
 const keys=['street','houseNumber','postalCode','city','country'] as const;
 return keys.every(k=>a[k].trim().toLowerCase()===b[k].trim().toLowerCase()) &&
 a.latitude!==null && a.longitude!==null && b.latitude!==null && b.longitude!==null &&
 a.latitude===b.latitude && a.longitude===b.longitude;
}
export function buildRiskRegister(buildingId:string, previousClimate:RiskItem[], previousEnvironmental:RiskItem[], preserve:boolean, location?:Pick<GeoLocation,'city'|'stateRegion'>) {
 const entries=sourceEntries(location);
 const merge=(defaults:Entry[], previous:RiskItem[]):RiskItem[]=>{
  const retained=preserve?previous:[];
  const base=defaults.map(e=>{
   const prior=retained.find(p=>p.category===e.category);
   if(prior)return {...e,...prior,sourceName:prior.sourceName||e.sourceName,sourceUrl:prior.sourceUrl||e.sourceUrl};
   return {...e,id:buildingId+'-'+e.category,dataDate:'Nicht abgerufen',spatialResolution:'Nicht nachgewiesen',
    availabilityStatus:'MANUAL_IMPORT_REQUIRED' as const,hazardClass:'UNKNOWN'};
  });
  return [...base,...retained.filter(p=>!defaults.some(e=>e.category===p.category))].map(p=>p.availabilityStatus==='AVAILABLE'?p:{...p,hazardClass:'UNKNOWN'});
 };
 return {climateRisks:merge(entries.climate,previousClimate),environmentalRisks:merge(entries.environmental,previousEnvironmental)};
}
