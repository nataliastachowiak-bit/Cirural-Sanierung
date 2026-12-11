export type HazardHint={name:string;priority:'attention'|'check';locations:string;action:string};
export function hazardHints(year:number|null):HazardHint[]{
const valid=year!==null&&Number.isInteger(year)&&year>=1000&&year<=new Date().getFullYear();
const y=valid?year as number:null;
const hints:HazardHint[]=[];
if(y===null||y<=1996)hints.push({name:'Asbest',priority:'attention',locations:'Faserzement, Putze, Spachtelmassen, Kleber, Bodenbeläge, technische Dämmung',action:'Baubeginn und Umbauten klären. Bei Baubeginn vor 31.10.1993 bzw. ungeklärter Bauhistorie Asbestverdacht fachkundig bewerten; vor Eingriff Erkundung und Schutzmaßnahmen planen.'});
if(y===null||y<=2000)hints.push({name:'Alte Mineralwolle (KMF)',priority:'attention',locations:'Dach-, Wand-, Decken- und technische Dämmung',action:'Einbauzeit und Produktnachweis klären, insbesondere Übergangszeit 1996–2000; fachkundige Bewertung nach TRGS 521.'});
if(y===null||y<=1989)hints.push({name:'PCB',priority:'check',locations:'Ältere Fugenmassen, Beschichtungen, elektrische Altgeräte',action:'Bauteilalter und Materialnachweise prüfen; bei Verdacht fachkundige Erkundung.'});
if(y===null||y<=1995)hints.push({name:'PAK und Holzschutzmittel (PCP/Lindan)',priority:'check',locations:'Teerhaltige Abdichtungen, alte Kleber, behandelte Holzbauteile',action:'Material- und Nutzungshistorie prüfen; Verdacht durch Fachkundige abklären.'});
if(y===null||y<1960)hints.push({name:'Blei',priority:'check',locations:'Historische Anstriche und Installationen',action:'Material und Einbauzeit prüfen; vor Bearbeitung fachkundige Bewertung.'});
hints.push({name:'Weitere material- und nutzungsbezogene Gefahrstoffe',priority:'check',locations:'Alle betroffenen Bauteile einschließlich späterer Umbauten und wiederverwendeter Materialien',action:'Bauakten, Sanierungshistorie und Materialnachweise prüfen. Bei Verdacht Erkundung, Arbeitsschutz und Entsorgungsplanung vor Eingriff.'});
return hints;
}
