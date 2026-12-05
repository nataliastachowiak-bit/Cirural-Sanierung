import * as XLSX from 'xlsx';
import {estimateRows,type PriceRow} from './renovation';
import {finance,numberInput,type FinanceInputs} from './economics';
export function makeCostWorkbook(groups:{name:string;rows:PriceRow[];inputs:FinanceInputs}[],meta:{project:string;building:string;scope:string;mode:string}){
 const wb=XLSX.utils.book_new();
 const info=[['Projekt',meta.project],['Gebäude',meta.building],['Modus',meta.mode],['Vergleichsumfang',meta.scope],['Erstellt',new Date().toISOString()],['Hinweis','Planungsannahmen; keine fachliche Freigabe. UNKNOWN nicht als Null interpretieren. Beträge netto außer ausdrücklich brutto. Formeln als berechneter Snapshot; Änderungen in der App neu exportieren.']];
 XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet(info),'Kontext');
 const rows:(string|number|null)[][]=[['Variante','Kategorie','Position','Menge','Einheit','Preis netto','Kosten netto','Quelle','Datum','Region','Preisbasis','Unsicherheit %','Status']];
 const summary:(string|number|null)[][]=[['Variante','Bekannte Teilsumme','Netto','Brutto (Basis)','Spanne min netto','Spanne max netto','Reserve','Investition mit Reserve netto','Investition mit Reserve brutto','Einsparung kWh/a','Einsparung €/a','LCC netto','Amortisation a']];
 const assumptions:(string|number|null)[][]=[['Variante','Parameter','Wert']];
 for(const g of groups){const sum=estimateRows(g.rows,numberInput(g.inputs.vat)??NaN),fin=finance(sum.totalNetEur,g.inputs);for(const [index,b] of sum.itemBreakdown.entries()){const r=g.rows[index],i=b.item;rows.push([g.name,r.category,r.label,i.quantity,r.unit,i.unitPriceNetEur,b.lineNetEur,r.source,r.date,r.region,r.basis??'ASSUMPTION',i.uncertaintyPct??null,b.lineNetEur===null?'UNKNOWN':i.status]);}summary.push([g.name,sum.knownNetSumEur,sum.totalNetEur,sum.totalGrossEur,sum.sensitivityRangeEur.lowNetEur,sum.sensitivityRangeEur.highNetEur,fin.contingency,fin.fundedNet,fin.fundedGross,fin.savingsKwh,fin.savingsEur,fin.lcc,fin.payback]);for(const [k,v] of Object.entries(g.inputs))assumptions.push([g.name,k,v]);}
 for(const [name,data] of [['Positionen',rows],['Ergebnisse',summary],['Annahmen',assumptions]] as const){const s=XLSX.utils.aoa_to_sheet(data.map(r=>r.map(c=>c===null?'UNKNOWN':c)));s['!cols']=data[0].map(()=>({wch:24}));XLSX.utils.book_append_sheet(wb,s,name);}
 return wb;
}
export function writeCostWorkbook(...args:Parameters<typeof makeCostWorkbook>){XLSX.writeFile(makeCostWorkbook(...args),'ResourceLoop-Kosten.xlsx');}
