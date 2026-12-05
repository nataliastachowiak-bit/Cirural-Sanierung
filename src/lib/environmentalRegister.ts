import type { RiskItem, GeoLocation } from '../types/resourceloop';

type Entry = Pick<RiskItem, 'category' | 'label' | 'sourceName' | 'renovationRelevance' | 'recommendedExpertCheck'>;
const climate: Entry[] = [
 {category:'RIVER_FLOOD',label:'Flusshochwasser',sourceName:'Zuständige Hochwassergefahrenkarten (in NRW: ELWAS)',renovationRelevance:'Keller, Erdgeschoss und Fluchtwege',recommendedExpertCheck:'Standortbezogene Hochwasserkarte und Schutzkonzept prüfen.'},
 {category:'HEAVY_RAIN',label:'Starkregen',sourceName:'BKG / kommunale Starkregengefahrenkarten',renovationRelevance:'Entwässerung und Rückstauschutz',recommendedExpertCheck:'Überflutungstiefen und Fließwege fachlich prüfen.'},
 {category:'WEATHER_CLIMATE',label:'Wetter und Klima',sourceName:'DWD Climate Data Center',renovationRelevance:'Witterungsbeanspruchung, Feuchte und Hitze',recommendedExpertCheck:'Relevante Klimazeiträume, Stationen und Bemessungsdaten prüfen.'}
];
const environmental: Entry[] = [
 {category:'GEOLOGY',label:'Geologie',sourceName:'Zuständiger geologischer Landesdienst',renovationRelevance:'Geologischer Untergrund',recommendedExpertCheck:'Geologische Karte und standortbezogene Daten fachlich auswerten.'},
 {category:'GROUND_CONDITIONS',label:'Baugrund',sourceName:'Geologischer Landesdienst / Baugrundgutachten',renovationRelevance:'Gründung, Setzungen und Tragfähigkeit',recommendedExpertCheck:'Geotechnische Untersuchung bei relevanten Eingriffen veranlassen.'},
 {category:'CONTAMINATED_SITES',label:'Altlasten',sourceName:'Zuständige kommunale Bodenschutzbehörde',renovationRelevance:'Bodeneingriffe und Entsorgungsplanung',recommendedExpertCheck:'Behördliche Auskunft und bei Bedarf Beprobung einholen.'}
];
export function sameRiskLocation(a: GeoLocation,b: GeoLocation): boolean {
 const keys=['street','houseNumber','postalCode','city','country'] as const;
 return keys.every(k=>a[k].trim().toLowerCase()===b[k].trim().toLowerCase()) &&
 a.latitude!==null && a.longitude!==null && b.latitude!==null && b.longitude!==null &&
 a.latitude===b.latitude && a.longitude===b.longitude;
}
export function buildRiskRegister(buildingId:string, previousClimate:RiskItem[], previousEnvironmental:RiskItem[], preserve:boolean) {
 const merge=(entries:Entry[], previous:RiskItem[]):RiskItem[]=>{
  const retained=preserve?previous:[];
  const base=entries.map(e=>retained.find(p=>p.category===e.category)??{
   ...e,id:buildingId+'-'+e.category,dataDate:'Nicht abgerufen',spatialResolution:'Nicht nachgewiesen',
   availabilityStatus:'MANUAL_IMPORT_REQUIRED' as const,hazardClass:'UNKNOWN'
  });
  return [...base,...retained.filter(p=>!entries.some(e=>e.category===p.category))].map(p=>p.availabilityStatus==='AVAILABLE'?p:{...p,hazardClass:'UNKNOWN'});
 };
 return {climateRisks:merge(climate,previousClimate),environmentalRisks:merge(environmental,previousEnvironmental)};
}
