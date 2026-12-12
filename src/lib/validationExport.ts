import ExcelJS from 'exceljs';
import {validationKpis,type ReviewRow} from './validationKpis';

// Only server-validated measurements; use plain cell values, never user-supplied formulas.
export async function buildValidationWorkbook(rows:ReviewRow[],exportedAt:string){
 const wb=new ExcelJS.Workbook();
 wb.creator='ResourceLoop AI';
 const summary=wb.addWorksheet('Auswertung'), runs=wb.addWorksheet('Messprotokolle'), tasks=wb.addWorksheet('Aufgaben');
 const k=validationKpis(rows);
 summary.addRows([['Kennzahl','Ist','Ziel / Definition'],['Export UTC',exportedAt,'Vollständiger Snapshot'],['Teilnehmermessungen',k.participants,'Keine eindeutigen Personen'],['Selbsttests',k.selftests,'Ausgeschlossen'],['Unklassifiziert',k.unclassified,'Ausgeschlossen'],['Abgeschlossen',k.completed,'Teilnehmer'],['Abgebrochen',k.aborted,'Teilnehmer'],['Ø Aufgabenzeit (s)',k.averageSeconds,'Nur abgeschlossene Teilnehmermessungen'],['Aufgabenerfolg (%)',k.success,'≥80; richtige / alle vorgesehenen Aufgaben'],['Fehlerquote (%)',k.errorRate,'Falsche / beantwortete Aufgaben'],['Produktnutzen (1–5)',k.usefulness,'≥4; n='+k.usefulnessN],['Benutzerfreundlichkeit (1–5)',k.usability,'≥4; n='+k.usabilityN],['Richtige Aufgaben',k.correct,'Teilnehmer'],['Falsche Aufgaben',k.wrong,'Teilnehmer'],['Übersprungen',k.skipped,'Teilnehmer'],['Hilfenutzung (Anzahl)',k.helpTotal,'Teilnehmer; n='+k.helpMeasured+' Aufgaben mit Messung'],['Aufgaben mit Hilfe (%)',k.helpRate,'Nur Aufgaben mit erfasster Hilfenutzung']]);
 runs.addRow(['Test-ID','Empfangen UTC','Quelle','Datentyp','Version','Fall','Status','Aufgabenzeit (s)','Richtig','Falsch','Übersprungen','Nutzen','Bedienbarkeit']);
 tasks.addRow(['Test-ID','Datentyp','Aufgabe','Zeit (s)','Status','Antwort 1','Antwort 2','Richtig','Besuchte Module','Hilfenutzung (Anzahl)']);
 for(const r of rows){
 const d=r.measurement;
 runs.addRow([r.runId,new Date(r.receivedAt).toISOString(),r.source,r.classification,d.version,d.caseId,d.status,d.totalTaskMs/1000,d.entries.filter(e=>e.correct===true).length,d.entries.filter(e=>e.correct===false).length,d.entries.filter(e=>e.outcome==='skipped').length,d.rating,d.usability??null]);
 for(const e of d.entries)tasks.addRow([r.runId,r.classification,e.id,e.elapsedMs/1000,e.outcome,e.answers[0]??null,e.answers[1]??null,e.correct,e.modules.join(', '),e.helpUses??null]);
 }
 for(const ws of [summary,runs,tasks]){
 ws.views=[{state:'frozen',ySplit:1}];
 ws.getRow(1).font={bold:true,color:{argb:'FFF7F5EF'}};
 ws.getRow(1).fill={type:'pattern',pattern:'solid',fgColor:{argb:'FF063D2F'}};
 ws.getRow(1).height=23;
 ws.columns.forEach((c,i)=>{c.width=i===0?39:23;});
 }
 summary.getColumn(3).width=68;
 tasks.getColumn(9).width=65;
 runs.autoFilter='A1:M1';tasks.autoFilter='A1:J1';
 return Buffer.from(await wb.xlsx.writeBuffer());
}
export function validationBackup(rows:ReviewRow[],exportedAt:string){
 return {format:'RL-VALIDATION-BACKUP-01',exportedAt,recordCount:rows.length,rows};
}
