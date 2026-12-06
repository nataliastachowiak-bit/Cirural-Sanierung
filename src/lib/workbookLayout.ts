import * as XLSX from 'xlsx';
export function applyWorkbookLayout(ws:XLSX.WorkSheet,rows:(string|number)[][]){
 const headers=rows[0]??[];
 ws['!cols']=headers.map((header,i)=>{
  const length=Math.max(String(header).length,...rows.slice(1).map(row=>String(row[i]??'').length));
  const longText=/quelle|begründung|kriterien|prüfanforderung|hinweis|sperrgründe|prüfung|funktion/i.test(String(header));
  return {wch:Math.min(longText?100:60,Math.max(14,length+3))};
 });
 if(ws['!ref'])ws['!autofilter']={ref:ws['!ref']};
 for(let col=0;col<headers.length;col++){
  const h=String(headers[col]);
  for(let row=1;row<rows.length;row++){
   const cell=ws[XLSX.utils.encode_cell({r:row,c:col})];
   if(cell?.t!=='n')continue;
   if(/EUR|Basispreis/.test(h))cell.z='#,##0.00';
   else if(/kg|kWh|Menge|Dicke|Tage|Jahre|index/i.test(h))cell.z='#,##0.00';
   else if(/%/.test(h))cell.z='0.0"%"';
  }
 }
 return ws;
}
