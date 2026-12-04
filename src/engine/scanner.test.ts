import {describe,it,expect} from 'vitest';
import {imagePayload,validatePhotos,validateScanOutput,canSuggest,validateMeasuredGeometry,validateDocumentInput,validateDocumentOutput,MAX_DOCUMENT_TEXT} from './scanner';
const jpeg='data:image/jpeg;base64,'+btoa('\xff\xd8\xff'+ 'a'.repeat(20));
const p={dataUrl:jpeg,mimeType:'image/jpeg',name:'fixture.jpg'};
const observation={imageIndex:1,quality:'USABLE',visibleFeatures:['profile'],visibleDamages:[],materialHints:['metal'],uncertainties:[]};
const output={componentClass:'window',componentType:'window',manufacturerHints:'UNKNOWN',materialHints:['metal'],constructionFeatures:[],visibleDamages:[],nameplateInfo:'UNKNOWN',documentedDimensions:'UNKNOWN',evidence:[],uncertainties:[],unobservableProperties:[],requiredFollowUpQuestions:[],recommendedAdditionalPhotos:[],sameComponent:'LIKELY_SAME',imageObservations:[observation]};
describe('scanner trust gates',()=>{
 it('validates MIME and signature, rejects nonimages',()=>{expect(imagePayload(jpeg,'image/jpeg')).not.toBeNull();expect(imagePayload(jpeg,'image/png')).toBeNull();expect(imagePayload('data:image/jpeg;base64,'+btoa('not an image'),'image/jpeg')).toBeNull();});
 it('requires 1–4 images',()=>{expect(validatePhotos([])).toBe(false);expect(validatePhotos([p])).toBe(true);expect(validatePhotos([p,p,p,p,p])).toBe(false);});
 it('rejects malformed or incomplete AI output',()=>{expect(validateScanOutput({},1)).toBeNull();expect(validateScanOutput({...output,materialHints:'metal'},1)).toBeNull();});
 it('requires exact unique image index coverage',()=>{expect(validateScanOutput(output,1)).not.toBeNull();expect(validateScanOutput(output,2)).toBeNull();expect(validateScanOutput({...output,imageObservations:[observation,observation]},2)).toBeNull();});
 it('blocks conflicting and unusable suggestions',()=>{expect(canSuggest(validateScanOutput(output,1)!)).toBe(true);expect(canSuggest(validateScanOutput({...output,sameComponent:'CONFLICT'},1)!)).toBe(false);expect(canSuggest(validateScanOutput({...output,imageObservations:[{...observation,quality:'UNUSABLE'}]},1)!)).toBe(false);});
 it('requires explicit finite measured geometry',()=>{expect(validateMeasuredGeometry('','','')).toBeNull();expect(validateMeasuredGeometry('1','1','NaN')).toBeNull();expect(validateMeasuredGeometry('1','1','2')).toBeNull();expect(validateMeasuredGeometry('2,5','2','0')).toEqual({lengthM:2.5,heightM:2,openingAreaM2:0});});
 it('rejects invalid counts and out-of-range or duplicate observation indexes',()=>{for(const count of [0,5,-1,1.5,NaN,Infinity])expect(validateScanOutput(output,count)).toBeNull();expect(validateScanOutput({...output,imageObservations:[{...observation,imageIndex:2}]},1)).toBeNull();expect(validateScanOutput({...output,imageObservations:[observation,{...observation,imageIndex:3}]},2)).toBeNull();});
 it('requires explicit same-object attribution and at least one usable image',()=>{const unknown=validateScanOutput({...output,sameComponent:'UNKNOWN'},1);expect(unknown).not.toBeNull();expect(canSuggest(unknown!)).toBe(false);const limited=validateScanOutput({...output,imageObservations:[{...observation,quality:'LIMITED'}]},1);expect(canSuggest(limited!)).toBe(false);const multi=validateScanOutput({...output,imageObservations:[observation,{...observation,imageIndex:2,quality:'LIMITED'}]},2);expect(multi).not.toBeNull();expect(canSuggest(multi!)).toBe(true);});
 it('enforces total photo byte budget and supported formats',()=>{const large='data:image/jpeg;base64,'+btoa('\xff\xd8\xff'+'a'.repeat(1024*1024));const q={...p,dataUrl:large};expect(validatePhotos([q])).toBe(true);expect(validatePhotos([q,q])).toBe(false);expect(validatePhotos([{...p,mimeType:'image/svg+xml'}])).toBe(false);expect(imagePayload(jpeg+'!',p.mimeType)).toBeNull();});
 it('rejects area overflow, underflow, non-finite dimensions and negative openings',()=>{for(const [l,h,o] of [['1e308','1e308','0'],['1e-300','1e-300','0'],['Infinity','2','0'],['2','2','-1'],['0','2','0']])expect(validateMeasuredGeometry(l,h,o)).toBeNull();expect(validateMeasuredGeometry('4','3','2')).toEqual({lengthM:4,heightM:3,openingAreaM2:2});});
});

describe('document trust boundary',()=>{
 const pdf='data:application/pdf;base64,'+btoa('%PDF-1.7\nsynthetic fixture');
 const item={field:'Dichte',value:'2700',unit:'kg/m³',pageRef:'S. 1',legibility:'CLEAR'};
 const raw={summary:'synthetic test only',extractedItems:[item]};
 it('requires exactly one nonempty permitted document payload',()=>{
  expect(validateDocumentInput({mimeType:'text/plain',textContent:'Dichte: 2700'})).toBe(true);
  expect(validateDocumentInput({mimeType:'text/csv',textContent:'a,b\n1,2'})).toBe(true);
  for(const x of [{},{mimeType:'text/plain',textContent:'   '},{mimeType:'text/plain',textContent:'ok',fileBase64:pdf},{mimeType:'application/pdf',textContent:'text'},{mimeType:'application/zip',fileBase64:pdf}])expect(validateDocumentInput(x)).toBe(false);
 });
 it('enforces text and decoded file size limits',()=>{
  expect(validateDocumentInput({mimeType:'text/plain',textContent:'a'.repeat(MAX_DOCUMENT_TEXT)})).toBe(true);
  expect(validateDocumentInput({mimeType:'text/plain',textContent:'a'.repeat(MAX_DOCUMENT_TEXT+1)})).toBe(false);
  expect(validateDocumentInput({mimeType:'application/pdf',fileBase64:'data:application/pdf;base64,'+btoa('%PDF-'+ 'x'.repeat(2*1024*1024))})).toBe(false);
 });
 it('requires matching MIME and valid base64 signature, without claiming full decoding',()=>{
  expect(validateDocumentInput({mimeType:'application/pdf',fileBase64:pdf})).toBe(true);
  expect(validateDocumentInput({mimeType:'image/jpeg',fileBase64:jpeg})).toBe(true);
  expect(validateDocumentInput({mimeType:'application/pdf',fileBase64:jpeg})).toBe(false);
  expect(validateDocumentInput({mimeType:'application/pdf',fileBase64:pdf+'!'})).toBe(false);
  expect(validateDocumentInput({mimeType:'application/pdf',fileBase64:'data:application/pdf;base64,'+btoa('not a PDF file')})).toBe(false);
 });
 it('never promotes model output to verified source evidence',()=>{
  const result=validateDocumentOutput({...raw,status:'SOURCE_DATA',verified:true});
  expect(result).toEqual({...raw,status:'AI_HYPOTHESIS'});
 });
 it('normalizes ambiguous, illegible and empty values to UNKNOWN',()=>{
  const result=validateDocumentOutput({...raw,extractedItems:[{...item,legibility:'AMBIGUOUS'},{...item,legibility:'ILLEGIBLE'},{...item,value:' '},item]});
  expect(result?.extractedItems.map(x=>x.value)).toEqual(['UNKNOWN','UNKNOWN','UNKNOWN','2700']);
  expect(result?.status).toBe('AI_HYPOTHESIS');
 });
 it('rejects malformed, oversized and invalid extraction responses',()=>{
  for(const x of [{},{...raw,summary:7},{...raw,extractedItems:[{...item,legibility:'VERIFIED'}]},{...raw,extractedItems:[{...item,field:' '}]},{...raw,extractedItems:Array(101).fill(item)}])expect(validateDocumentOutput(x)).toBeNull();
 });
});
