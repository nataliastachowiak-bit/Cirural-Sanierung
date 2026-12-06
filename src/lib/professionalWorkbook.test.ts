import {describe,it,expect} from 'vitest';
import * as XLSX from 'xlsx';
import ExcelJS from 'exceljs';
import {serializeProfessionalWorkbook} from './professionalWorkbook';
describe('professional export',()=>{
 it('preserves values and applies styles after roundtrip',async()=>{
 const wb=XLSX.utils.book_new();
 const ws=XLSX.utils.aoa_to_sheet([['Kosten EUR','Sperrgründe','Quelle'],[42800,'Langer Nachweis '.repeat(30),'=1+1'],[null,'UNKNOWN','Quelle']]);
 ws['!cols']=[{wch:20},{wch:50},{wch:20}];
 ws.A2.z='#,##0.00';XLSX.utils.book_append_sheet(wb,ws,'Test');
 const bytes=await serializeProfessionalWorkbook(wb);
 const result=new ExcelJS.Workbook();await result.xlsx.load(bytes);
 const sheet=result.getWorksheet('Test')!;
 expect(sheet.getCell('A2').value).toBe(42800);
 expect(sheet.getCell('A2').numFmt).toBe('#,##0.00');
 expect(sheet.getCell('B2').value).toBe('Langer Nachweis '.repeat(30));
 expect(sheet.getCell('B2').alignment.wrapText).toBe(true);
 expect(sheet.getRow(2).height).toBeGreaterThan(32);
 expect(sheet.getCell('C2').value).toBe('=1+1');
 expect(sheet.getCell('B3').value).toBe('UNKNOWN');
 expect(sheet.views[0].state).toBe('frozen');
 });
});
