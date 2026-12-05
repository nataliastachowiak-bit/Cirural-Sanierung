export function validateUpload(input:string,mime:string):string|null {
 const match=/^data:([^;,]+);base64,(.*)$/s.exec(input);
 if(input.startsWith('data:')&&(!match||match[1]!==mime))return null;
 const raw=match?match[2]:input;
 if(!raw||raw.length>Math.ceil(10*1024*1024/3)*4||raw.length%4!==0||!/^[A-Za-z0-9+/]+={0,2}$/.test(raw))return null;
 const bytes=Buffer.from(raw,'base64');
 if(bytes.length>10*1024*1024||bytes.toString('base64')!==raw)return null;
 const starts=(signature:number[])=>bytes.length>=signature.length&&signature.every((v,i)=>bytes[i]===v);
 const valid=mime==='image/jpeg'?starts([255,216,255])&&bytes.length>4&&bytes[bytes.length-2]===255&&bytes[bytes.length-1]===217:
 mime==='image/png'?starts([137,80,78,71,13,10,26,10])&&bytes.length>=33:
 mime==='image/webp'?bytes.length>=20&&bytes.toString('ascii',0,4)==='RIFF'&&bytes.toString('ascii',8,12)==='WEBP':
 mime==='application/pdf'?bytes.length>=8&&bytes.toString('ascii',0,5)==='%PDF-':false;
 return valid?raw:null;
}
