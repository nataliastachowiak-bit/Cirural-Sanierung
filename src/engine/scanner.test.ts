import {describe,it,expect} from 'vitest';
import {imagePayload,validatePhotos,validateScanOutput,canSuggest,validateMeasuredGeometry} from './scanner';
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
});
