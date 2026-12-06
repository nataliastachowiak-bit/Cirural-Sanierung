import {describe,it,expect} from 'vitest';
import {validateScanResponse,validateDocumentResponse} from './aiResponseValidation';
const scan={componentClass:'Test',componentType:'Test',manufacturerHints:'',materialHints:[],constructionFeatures:[],visibleDamages:[],nameplateInfo:'',documentedDimensions:'2 m',evidence:[],uncertainties:[],unobservableProperties:[],requiredFollowUpQuestions:[],recommendedAdditionalPhotos:[]};
describe('QA-04 response safeguards',()=>{
 it('rejects missing fields',()=>expect(()=>validateScanResponse({},false)).toThrow());
 it('rejects wrong types',()=>expect(()=>validateScanResponse({...scan,materialHints:'test'},false)).toThrow());
 it('removes uncalibrated dimensions and extra fields',()=>{const result=validateScanResponse({...scan,status:'VERIFIED',unexpected:true},false);expect(result.documentedDimensions).toBe('');expect(result.status).toBe('AI_HYPOTHESIS');expect(result).not.toHaveProperty('unexpected');});
 it('retains calibrated dimension hypotheses',()=>expect(validateScanResponse(scan,true).documentedDimensions).toBe('2 m'));
 it('rejects invalid legibility',()=>expect(()=>validateDocumentResponse({summary:'Test',extractedItems:[{field:'a',value:'b',unit:'',pageRef:'1',legibility:'VERIFIED'}]})).toThrow());
 it('keeps extracted data unconfirmed',()=>expect(validateDocumentResponse({summary:'Test',extractedItems:[],status:'VERIFIED'}).status).toBe('AI_HYPOTHESIS'));
});
