import { z } from 'zod';
const line=z.string().max(8000);
const list=z.array(line).max(100);
export const scanResponseSchema=z.object({
 componentClass:line,componentType:line,manufacturerHints:line,materialHints:list,
 constructionFeatures:list,visibleDamages:list,nameplateInfo:line,documentedDimensions:line,
 evidence:list,uncertainties:list,unobservableProperties:list,requiredFollowUpQuestions:list,
 recommendedAdditionalPhotos:list
});
export const documentResponseSchema=z.object({
 summary:line,extractedItems:z.array(z.object({
 field:line,value:line,unit:line,pageRef:line,legibility:z.enum(['CLEAR','AMBIGUOUS','ILLEGIBLE'])
 })).max(200)
});
export function validateScanResponse(value:unknown,scaleCalibrated:boolean){
 const parsed=scanResponseSchema.parse(value);
 return {...parsed,documentedDimensions:scaleCalibrated?parsed.documentedDimensions:'',status:'AI_HYPOTHESIS' as const};
}
export function validateDocumentResponse(value:unknown){
 return {...documentResponseSchema.parse(value),status:'AI_HYPOTHESIS' as const};
}
