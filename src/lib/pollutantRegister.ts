import type { Component } from '../types/resourceloop';
export const pollutantRegister=[
 {id:'asbestos',name:'Asbest',terms:/asbest|asbestos|faserzement/i,check:'Fachkundige Schadstofferkundung; bei Bedarf geeignete Laboranalytik.',context:'Historische Bauprodukte, Platten, Kleber und Spachtelmassen'},
 {id:'pcb',name:'PCB',terms:/\bpcb\b|polychlorierte biphenyle/i,check:'Materialbezogene PCB-Untersuchung fachlich prüfen.',context:'Historische Fugendichtstoffe, Beschichtungen'},
 {id:'pah',name:'PAK',terms:/\bpak\b|\bpah\b|teer|tar adhesive/i,check:'PAK-Analytik und Entsorgungsrelevanz fachlich prüfen.',context:'Teerhaltige Produkte, historische Klebstoffe'},
 {id:'mmvf',name:'Künstliche Mineralfasern',terms:/\bkmf\b|mineralwolle|mineral wool|glaswolle|steinwolle/i,check:'Produktalter, Fasereigenschaften und Nachweise prüfen.',context:'Mineralische Dämmstoffe'},
 {id:'lead',name:'Blei',terms:/\bblei\b|\blead\b/i,check:'Beschichtungs- oder Materialanalyse fachlich prüfen.',context:'Historische Anstriche und metallische Bauteile'},
 {id:'pcp',name:'PCP / Holzschutzmittel',terms:/\bpcp\b|holzschutzmittel/i,check:'Holzschutzmittelanalytik fachlich prüfen.',context:'Historisch behandeltes Holz'},
 {id:'hbcd',name:'HBCD',terms:/\bhbcd\b|\bhbcdd\b|\beps\b|\bxps\b/i,check:'Produktnachweis und gegebenenfalls HBCD-Analytik prüfen.',context:'Polystyrol-Dämmstoffe'}
] as const;
export function screenPollutants(component:Component){
 const text=[...component.layers.flatMap(l=>[l.materialName,l.pollutantNote??'']),...component.hypotheses.flatMap(h=>[h.proposedMaterial,...h.uncertainties])].join(' ');
 return pollutantRegister.map(p=>({id:p.id,name:p.name,context:p.context,check:p.check,matched:p.terms.test(text),finding:'UNKNOWN' as const,installationYear:component.installationYear}));
}
