import ExcelJS from 'exceljs';
import * as XLSX from 'xlsx';
export async function serializeProfessionalWorkbook(source:XLSX.WorkBook){
 const target=new ExcelJS.Workbook();
 target.creator='ResourceLoop AI';
 for(const name of source.SheetNames){
  const input=source.Sheets[name];
  const output=target.addWorksheet(name,{views:[{state:'frozen',ySplit:1}]});
  if(!input['!ref'])continue;
  const range=XLSX.utils.decode_range(input['!ref']);
  const widths:number[]=[];
  for(let c=range.s.c;c<=range.e.c;c++){
   const preferred=input['!cols']?.[c]?.wch??20;
   const width=Math.max(14,Math.min(56,preferred));
   widths[c]=width;output.getColumn(c+1).width=width;
  }
  for(let r=range.s.r;r<=range.e.r;r++){
   const row=output.getRow(r+1);
   let lines=1;
   for(let c=range.s.c;c<=range.e.c;c++){
    const sourceCell=input[XLSX.utils.encode_cell({r,c})];
    const cell=row.getCell(c+1);
    if(!sourceCell||sourceCell.v===undefined)continue;
    const value=sourceCell.v;
    if(typeof value==='number'&&Number.isFinite(value))cell.value=value;
    else if(typeof value==='boolean')cell.value=value;
    else cell.value=String(value??'UNKNOWN');
    if(sourceCell.z&&typeof value==='number')cell.numFmt=sourceCell.z;
    cell.alignment={vertical:'top',horizontal:typeof value==='number'?'right':'left',wrapText:true};
    cell.font={name:'Calibri',size:11,color:{argb:r===0?'FFFFFFFF':value==='UNKNOWN'?'FF9A5B13':'FF101714'},bold:r===0};
    cell.fill={type:'pattern',pattern:'solid',fgColor:{argb:r===0?'FF063D2F':r%2===0?'FFF7F5EF':'FFFFFFFF'}};
    if(r===0)cell.border={bottom:{style:'medium',color:{argb:'FFC6A45A'}}};
    if(typeof value==='string')lines=Math.max(lines,value.split(/\r?\n/).reduce((n,line)=>n+Math.max(1,Math.ceil(line.length/Math.max(8,Math.floor(widths[c]*0.85)))),0));
   }
   row.height=Math.min(409,Math.max(r===0?32:22,lines*16+8));
  }
  output.autoFilter={from:{row:1,column:1},to:{row:range.e.r+1,column:range.e.c+1}};
 }
 return target.xlsx.writeBuffer();
}
