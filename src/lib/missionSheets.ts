import {createSign} from 'node:crypto';

type MissionEntry={id:string;elapsedMs:number;outcome:string;answers:(string|number)[];correct:boolean|null;modules:string[]};
type Mission={version:string;runId:string;caseId:string;entries:MissionEntry[];rating:number|null;usability?:number|null;status:string;totalTaskMs:number};
type Cell=string|number;
export function missionSheetRow(d:Mission,receivedAt:string):Cell[]{
 const [a,b,c]=d.entries;
 const outcome=(e:MissionEntry|undefined)=>!e?'':e.outcome==='answered'?(e.correct===true?'richtig':'falsch'):e.outcome;
 const time=(e:MissionEntry|undefined)=>e?e.elapsedMs/1000:'';
 return [d.runId,receivedAt,d.version,d.caseId,d.status,time(a),outcome(a),a?.answers[0]??'',time(b),outcome(b),b?.answers[0]??'',b?.answers[1]??'',time(c),outcome(c),c?.answers[0]??'',d.totalTaskMs/1000,d.entries.filter(e=>e.correct===true).length,d.entries.filter(e=>e.correct===false).length,d.entries.filter(e=>e.outcome==='skipped').length,d.rating??'',[...new Set(d.entries.flatMap(e=>e.modules))].join(', '),'Unklassifiziert',d.usability??''];
}
export function missionSheetsConfigured(){return Boolean(process.env.RESOURCELOOP_VALIDATION_SHEET_ID&&process.env.RESOURCELOOP_SHEETS_SERVICE_ACCOUNT_JSON);}
let queue:Promise<unknown>=Promise.resolve();
async function save(d:Mission,receivedAt:string){
 const id=process.env.RESOURCELOOP_VALIDATION_SHEET_ID;
 if(!id||!/^[-\w]+$/.test(id))throw Error('Missing validation sheet ID');
 const account=JSON.parse(process.env.RESOURCELOOP_SHEETS_SERVICE_ACCOUNT_JSON??'{}');
 if(typeof account.client_email!=='string'||typeof account.private_key!=='string')throw Error('Missing Sheets service account');
 const now=Math.floor(Date.now()/1000),enc=(v:unknown)=>Buffer.from(JSON.stringify(v)).toString('base64url');
 const unsigned=enc({alg:'RS256',typ:'JWT'})+'.'+enc({iss:account.client_email,scope:'https://www.googleapis.com/auth/spreadsheets',aud:'https://oauth2.googleapis.com/token',iat:now,exp:now+3600});
 const signature=createSign('RSA-SHA256').update(unsigned).end().sign(account.private_key).toString('base64url');
 const token=await fetch('https://oauth2.googleapis.com/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer',assertion:unsigned+'.'+signature}),signal:AbortSignal.timeout(10000)});
 if(!token.ok)throw Error('Sheets authentication failed');
 const auth=await token.json() as {access_token?:string};if(!auth.access_token)throw Error('Sheets authentication failed');
 const headers={Authorization:'Bearer '+auth.access_token,'Content-Type':'application/json'};
 const base='https://sheets.googleapis.com/v4/spreadsheets/'+encodeURIComponent(id)+'/values/';
 const range=encodeURIComponent('Messprotokolle!A2:W1000');
 const r=await fetch(base+range+'?valueRenderOption=UNFORMATTED_VALUE',{headers,signal:AbortSignal.timeout(10000)});
 if(!r.ok)throw Error('Sheets read failed');
 const rows=(await r.json() as {values?:Cell[][]}).values??[];
 const row=missionSheetRow(d,receivedAt),existing=rows.find(x=>x[0]===d.runId);
 if(existing){
   for(let i=2;i<21;i++)if((existing[i]??'')!==row[i])throw Error('Measurement ID conflict');
   if((existing[22]??'')!==row[22])throw Error('Measurement ID conflict');
   return;
 }
 if(rows.length>=999)throw Error('Validation sheet capacity reached');
 const write=await fetch(base+encodeURIComponent('Messprotokolle!A1:W1000')+':append?valueInputOption=RAW&insertDataOption=INSERT_ROWS',{method:'POST',headers,body:JSON.stringify({majorDimension:'ROWS',values:[row]}),signal:AbortSignal.timeout(10000)});
 if(!write.ok)throw Error('Sheets append failed');
 const receipt=await write.json() as {updates?:{updatedRows?:number}};
 if(receipt.updates?.updatedRows!==1)throw Error('Sheets write not confirmed');
}
export function saveMissionToSheets(d:Mission,receivedAt:string):Promise<void>{
 const run=queue.then(()=>save(d,receivedAt));queue=run.catch(()=>{});return run;
}
