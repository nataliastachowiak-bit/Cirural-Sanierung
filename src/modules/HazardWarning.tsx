import React from 'react';
import {AlertTriangle} from 'lucide-react';
import {hazardHints} from '../lib/hazardHints';
export function parseConstructionYear(value:string,unknown=false):number|null{
 if(unknown||!value.trim())return null;
 const n=Number(value);return Number.isInteger(n)&&n>=1000&&n<=new Date().getFullYear()?n:null;
}
export function HazardWarning({value,unknown=false}:{value:string;unknown?:boolean}){
 const year=parseConstructionYear(value,unknown);
 const invalid=!unknown&&!!value.trim()&&year===null;
 const hints=hazardHints(year);
 return <section aria-label="Gefahrstoff-Frühwarnung" className="rounded-lg border border-[#C6A45A] bg-[#F7F5EF] p-4 text-xs space-y-3">
 <h3 className="flex items-center gap-2 font-semibold text-[#101714]"><AlertTriangle className="h-5 w-5 shrink-0 text-[#9A5B13]"/>{hints.some(h=>h.priority==='attention')?'ACHTUNG – potenzieller Gefahrstoffverdacht':'Gefahrstoffe – materialspezifische Prüfung erforderlich'}</h3>
 <p role="status">{invalid?'Ungültiges Baujahr – bitte korrigieren.':year===null?'Baujahr unbekannt: Bau- und Umbauhistorie klären.':'Baujahr '+year+' · vorläufige Prüfschwerpunkte'}</p>
 <ul className="space-y-2">{hints.map(h=><li key={h.name} className="border-t border-[#C6A45A]/40 pt-2"><strong>{h.name}</strong><p>{h.locations}</p><p className="text-[#063D2F]">{h.action}</p></li>)}</ul>
 <p className="font-semibold">Kein Schadstoffnachweis, keine Entwarnung, keine fachliche Freigabe. Vor Eingriff fachkundige Erkundung und Schutzmaßnahmen einplanen.</p></section>;
}
