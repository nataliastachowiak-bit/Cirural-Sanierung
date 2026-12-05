import * as XLSX from 'xlsx';
import {jsPDF} from 'jspdf';
import type {ReportData,ReportCell} from './reportModel';
const display=(v:ReportCell|undefined)=>v===null||v===undefined?'UNKNOWN':String(v);
export function createReportWorkbook(report:ReportData){
 const wb=XLSX.utils.book_new();
 for(const t of report.tables){
  // Excel has a 32,767-character cell limit; preserve long evidence in continuation rows.
  const data:(string|number|boolean)[][]=[... [t.headers]];
  for(const row of t.rows){const chunks=row.map(v=>typeof v==='string'&&v.length>30000?Array.from({length:Math.ceil(v.length/30000)},(_,i)=>v.slice(i*30000,(i+1)*30000)):[v===null?'UNKNOWN':v]);const n=Math.max(1,...chunks.map(c=>c.length));for(let i=0;i<n;i++)data.push(chunks.map(c=>c[i]??''));}
  const sheet=XLSX.utils.aoa_to_sheet(data.length>1?data:[...data,['Keine gespeicherten Einträge']]);
  sheet['!cols']=t.headers.map(h=>({wch:Math.min(42,Math.max(16,h.length+2))}));
  // AOA string cells remain strings, not executable formulas.
  if(sheet['!ref'])sheet['!autofilter']={ref:sheet['!ref']};
  XLSX.utils.book_append_sheet(wb,sheet,t.name.slice(0,31));
 }
 return wb;
}
export function createReportPdf(report:ReportData){
 const doc=new jsPDF({unit:'mm',format:'a4',compress:true});
 let y=25;
 const header=()=>{doc.setFillColor(6,61,47);doc.rect(0,0,210,17,'F');doc.setTextColor(255,255,255);doc.setFont('helvetica','bold');doc.setFontSize(11);doc.text('RESOURCELOOP AI  /  '+report.mode,15,10.5);doc.setTextColor(16,23,20);y=25;};
 const next=()=>{doc.addPage();header();};
 const safe=(s:string)=>s.replace(/CO₂/g,'CO2').replace(/CO₂e/g,'CO2e').replace(/→/g,' > ').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,' ');
 const line=(s:string,bold=false,size=9)=>{doc.setFont('helvetica',bold?'bold':'normal');doc.setFontSize(size);doc.setTextColor(16,23,20);const lines=doc.splitTextToSize(safe(s),180) as string[];for(const part of lines){if(y>278)next();doc.setFont('helvetica',bold?'bold':'normal');doc.setFontSize(size);doc.text(part,15,y);y+=size*0.43+0.9;}};
 const heading=(s:string)=>{if(y>253)next();doc.setDrawColor(198,164,90);doc.line(15,y,195,y);y+=7;line(s,true,12);y+=2;};
 header();line('Sanierungsentscheidungsbericht',true,20);line(report.projectName+' / '+report.buildingName,true,13);line('Berichts-ID: '+report.id+' | '+report.createdAt);line(report.notice);y+=3;
 for(const t of report.tables){heading(t.title);if(!t.rows.length){line('Keine gespeicherten Einträge / UNKNOWN');y+=3;continue;}for(const [i,row] of t.rows.entries()){if(y>254)next();if(t.headers.length===2&&t.headers[0]==='Feld'){line(display(row[0])+': '+display(row[1]));}else{line('Eintrag '+(i+1)+' · '+display(row[0]),true,9);for(let j=1;j<t.headers.length;j++)line(t.headers[j]+': '+display(row[j]));}y+=2;}y+=3;}
 const count=doc.getNumberOfPages();for(let i=1;i<=count;i++){doc.setPage(i);doc.setDrawColor(198,164,90);doc.line(15,284,195,284);doc.setFont('helvetica','normal');doc.setFontSize(8);doc.setTextColor(80,90,84);doc.text(report.id+' | Planungsstand, keine Fachfreigabe',15,289);doc.text(i+' / '+count,195,289,{align:'right'});}
 return doc;
}
export function downloadReport(report:ReportData,format:'PDF'|'XLSX'|'JSON'){
 const name='ResourceLoop-'+report.mode+'-'+report.id;
 if(format==='PDF'){createReportPdf(report).save(name+'.pdf');return;}
 if(format==='XLSX'){XLSX.writeFile(createReportWorkbook(report),name+'.xlsx');return;}
 const url=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download=name+'.json';a.click();URL.revokeObjectURL(url);
}
