import type {GeoLocation} from '../types/resourceloop';
import type {PriceRow} from './renovation';
import {addressKey,validCoordinates,isNrw} from './gis';

export const RISK_SOURCES={
 flood:{label:'Flusshochwasser / HQ100 / HQextrem',provider:'Land NRW / ELWAS',url:'https://www.wms.nrw.de/umwelt/HW_Gefahrenkarte',portal:'https://www.elwasweb.nrw.de/',license:'Land NRW – Quellen- und Lizenzangaben des Dienstes beachten',nrw:true,mode:'WMS',measure:'Amtliche Gefahrenkarte und Gebäudeöffnungen prüfen; Rückstauschutz fachlich planen.'},
 rain:{label:'Starkregen / Überflutung',provider:'BKG Hinweiskarte Starkregengefahren',url:'https://sgx.geodatenzentrum.de/wms_starkregen',portal:'https://gdz.bkg.bund.de/index.php/default/open-data/wms-hinweiskarte-starkregengefahren-wms-starkregen.html',license:'BKG, dl-de/by-2-0; Datenquellen und Datenstand am Produkt prüfen. Unveränderte Kartenansicht.',nrw:false,mode:'WMS',measure:'Geländeabfluss, Öffnungen und Entwässerung fachlich untersuchen; Modell ersetzt keine örtliche Prüfung.'},
 geology:{label:'Geologie / Boden',provider:'Geologischer Dienst NRW',url:'https://www.wms.nrw.de/gd/GK100',portal:'https://www.gd.nrw.de/pr_kd.htm',license:'Geologischer Dienst NRW – Quellen- und Lizenzangaben des Dienstes beachten',nrw:true,mode:'WMS',measure:'Kartierte Geologie mit Bohrdaten und geotechnischer Untersuchung abgleichen.'},
 ground:{label:'Baugrund / Fundament',provider:'Geologischer Dienst NRW / Fachgutachten',url:'',portal:'https://www.gdu.nrw.de/',license:'Gutachten mit Berechtigung dokumentieren',nrw:false,mode:'MANUAL',measure:'Baugrund-, Grundwasser- und Tragwerksgutachten einholen; keine Tragfähigkeit aus GIS ableiten.'},
 weather:{label:'Aktuelle Wetterwarnungen',provider:'Deutscher Wetterdienst',url:'https://maps.dwd.de/geoserver/dwd/wms',portal:'https://geoportal.dwd.de/',license:'DWD – amtliche Warnungen; Zeitpunkt und Gültigkeit im Original prüfen',nrw:false,mode:'WMS',measure:'Amtliche Warnungen bei Arbeiten beachten; nach Ereignissen gegebenenfalls Sicht- und Fachprüfung. Keine Aussage über historische Gebäudebelastung.'},
 contamination:{label:'Altlasten / Bodenverunreinigung',provider:'Zuständige Untere Bodenschutzbehörde',url:'',portal:'https://www.geoportal.nrw/',license:'Amtliche Auskunft; Zugriff und Weitergabe nach Berechtigung',nrw:false,mode:'MANUAL',measure:'Grundstücksbezogene Katasterauskunft einholen; bei Verdacht fachkundige Erkundung vor Eingriff.'}
} as const;
export type RiskKey=keyof typeof RISK_SOURCES;
export type SiteEvidence={key:RiskKey;site:string;finding:'HINT'|'NO_INDICATION'|'UNKNOWN';source:string;date:string;scope:string;note:string;savedAt:string};
export type SiteLayer={name:string;title:string};
export function siteKey(l:GeoLocation){return addressKey(l)+'|'+String(l.latitude)+'|'+String(l.longitude)+'|'+(l.stateRegion??'');}
export function eligibleSource(key:RiskKey,l:GeoLocation){return ['VERIFIED','MANUAL'].includes(l.geocodingStatus)&&validCoordinates(l.latitude,l.longitude)&&(!RISK_SOURCES[key].nrw||isNrw(l.stateRegion))&&['deutschland','germany','de','bundesrepublik deutschland'].includes(l.country.trim().toLowerCase());}
export function validEvidence(e:SiteEvidence){const d=Date.parse(e.date+'T00:00:00Z');return e.finding!=='UNKNOWN'&&!!e.source.trim()&&!!e.scope.trim()&&!!e.note.trim()&&/^\d{4}-\d{2}-\d{2}$/.test(e.date)&&Number.isFinite(d)&&new Date(d).toISOString().slice(0,10)===e.date&&d<=Date.now();}
export function currentEvidence(e:SiteEvidence|undefined,l:GeoLocation){return !!e&&e.site===siteKey(l)&&validEvidence(e);}
export function riskStatus(e:SiteEvidence|undefined,l:GeoLocation){return currentEvidence(e,l)?e!.finding:'UNKNOWN';}
export function riskCostRows(key:RiskKey):PriceRow[]{
 const defs:Record<RiskKey,[string,PriceRow['category']][]>={
 flood:[['Hochwasser-Fachprüfung und Rückstauschutzkonzept','SURVEY']],
 rain:[['Starkregen / Entwässerungs- und Geländekonzept','SURVEY']],
 geology:[['Geologische und geotechnische Vorprüfung','SURVEY']],
 ground:[['Baugrunduntersuchung / Tragwerksgutachten (Umfang prüfen)','TESTING']],
 weather:[['Ereignisbezogene Dach- / Fassadeninspektion (falls erforderlich)','SURVEY']],
 contamination:[['Altlastenauskunft / fachkundige Erkundung (Umfang prüfen)','TESTING']]
 };
 return defs[key].map(([label,category],i)=>({id:'site-risk-'+key+'-'+i,category,label,unit:'Psch',quantity:'',price:'',source:'',date:'',region:'',uncertainty:''}));
}
export function appendRiskCosts(rows:PriceRow[],key:RiskKey){const ids=new Set(rows.map(r=>r.id));return [...rows,...riskCostRows(key).filter(r=>!ids.has(r.id))];}
