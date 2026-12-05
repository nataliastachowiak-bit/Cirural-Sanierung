import {z} from 'zod';
export const MAX_SCAN_FILES=4;
export const MAX_SCAN_BYTES=2*1024*1024;
export const IMAGE_MIMES=['image/jpeg','image/png','image/webp'] as const;
export type ScanMime=typeof IMAGE_MIMES[number];
export type ScanPhoto={dataUrl:string;mimeType:string;name:string};
export function validImageMime(m:string):m is ScanMime{return (IMAGE_MIMES as readonly string[]).includes(m);}
export function imagePayload(dataUrl:string,mime:string){
 if(!validImageMime(mime))return null;
 const prefix='data:'+mime+';base64,';
 if(!dataUrl.startsWith(prefix))return null;
 const b64=dataUrl.slice(prefix.length);
 if(!b64||b64.length>Math.ceil(MAX_SCAN_BYTES/3)*4||b64.length%4!==0||!/^[A-Za-z0-9+/]+={0,2}$/.test(b64))return null;
 try{const head=atob(b64.slice(0,16));const bytes=b64.length*3/4-(b64.endsWith('==')?2:b64.endsWith('=')?1:0);
 const ok=mime==='image/jpeg'?head.charCodeAt(0)===255&&head.charCodeAt(1)===216&&head.charCodeAt(2)===255:mime==='image/png'?head.startsWith('\x89PNG\r\n\x1a\n'):head.startsWith('RIFF')&&head.slice(8,12)==='WEBP';
 return ok&&bytes>12?{data:b64,bytes,mimeType:mime}:null;}catch{return null;}
}
export function validatePhotos(photos:ScanPhoto[]){
 if(photos.length<1||photos.length>MAX_SCAN_FILES)return false;
 const payloads=photos.map(p=>imagePayload(p.dataUrl,p.mimeType));
 return payloads.every(p=>p!==null)&&payloads.reduce((n,p)=>n+(p?.bytes??0),0)<=MAX_SCAN_BYTES;
}
const str=z.string().max(2000),list=z.array(str).max(30);
export const ScanOutputSchema=z.object({
 componentClass:str,componentType:str,manufacturerHints:str,materialHints:list,constructionFeatures:list,visibleDamages:list,nameplateInfo:str,documentedDimensions:str,evidence:list,uncertainties:list,unobservableProperties:list,requiredFollowUpQuestions:list,recommendedAdditionalPhotos:list,
 sameComponent:z.enum(['LIKELY_SAME','CONFLICT','UNKNOWN']),
 imageObservations:z.array(z.object({imageIndex:z.number().int().min(1).max(4),quality:z.enum(['USABLE','LIMITED','UNUSABLE']),visibleFeatures:list,visibleDamages:list,materialHints:list,uncertainties:list})).min(1).max(4)
});
export type ScanOutput=z.infer<typeof ScanOutputSchema>;
export function validateScanOutput(input:unknown,count:number){
 if(!Number.isInteger(count)||count<1||count>MAX_SCAN_FILES)return null;
 const parsed=ScanOutputSchema.safeParse(input);if(!parsed.success)return null;
 const d=parsed.data;const indices=d.imageObservations.map(x=>x.imageIndex);
 if(indices.length!==count||new Set(indices).size!==count||indices.some(i=>i>count))return null;
 return d;
}
export function canSuggest(d:ScanOutput){return d.sameComponent==='LIKELY_SAME'&&d.imageObservations.some(x=>x.quality==='USABLE');}
export function validateMeasuredGeometry(length:string,height:string,opening:string){
 const inputs=[length,height,opening];if(inputs.some(x=>!x.trim()))return null;
 const [l,h,o]=inputs.map(x=>Number(x.replace(',','.')));
 const area=l*h;
 if(![l,h,o,area].every(Number.isFinite)||l<=0||h<=0||area<=0||o<0||o>area)return null;
 return {lengthM:l,heightM:h,openingAreaM2:o};
}


// Document extraction is always an unverified AI hypothesis, never source evidence.
export const MAX_DOCUMENT_TEXT=40000;
export function validateDocumentInput(input:{mimeType?:string;fileBase64?:string;textContent?:string}){
 const {mimeType,fileBase64,textContent}=input;
 if(mimeType==='text/plain'||mimeType==='text/csv'){
   return fileBase64===undefined&&typeof textContent==='string'&&textContent.trim().length>0&&textContent.length<=MAX_DOCUMENT_TEXT&&new TextEncoder().encode(textContent).length<=MAX_SCAN_BYTES;
 }
 if(typeof fileBase64!=='string'||textContent!==undefined)return false;
 if(mimeType==='image/jpeg'||mimeType==='image/png')return imagePayload(fileBase64,mimeType)!==null;
 if(mimeType!=='application/pdf'||!fileBase64.startsWith('data:application/pdf;base64,'))return false;
 const b64=fileBase64.slice('data:application/pdf;base64,'.length);
 if(!b64||b64.length>Math.ceil(MAX_SCAN_BYTES/3)*4||b64.length%4!==0||!/^[A-Za-z0-9+/]+={0,2}$/.test(b64))return false;
 const bytes=b64.length*3/4-(b64.endsWith('==')?2:b64.endsWith('=')?1:0);
 if(bytes<8||bytes>MAX_SCAN_BYTES)return false;
 try{return atob(b64.slice(0,16)).startsWith('%PDF-');}catch{return false;}
}
const DocItemSchema=z.object({
 field:z.string().trim().min(1).max(300),
 value:z.string().max(2000),
 unit:z.string().max(100).optional(),
 pageRef:z.string().max(200).optional(),
 legibility:z.enum(['CLEAR','AMBIGUOUS','ILLEGIBLE'])
});
const DocOutputSchema=z.object({summary:z.string().max(8000),extractedItems:z.array(DocItemSchema).max(100)});
export function validateDocumentOutput(input:unknown){
 const parsed=DocOutputSchema.safeParse(input);
 if(!parsed.success)return null;
 return {summary:parsed.data.summary,extractedItems:parsed.data.extractedItems.map(item=>({...item,value:item.legibility==='CLEAR'&&item.value.trim()?item.value:'UNKNOWN'})),status:'AI_HYPOTHESIS' as const};
}
