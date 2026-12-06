import type {MaterialEvidence} from '../types/resourceloop';
export function createMaterialEvidence(input:Pick<MaterialEvidence,'kind'|'parameter'|'result'|'unit'|'sourceRef'|'sampleRef'>,id:string,recordedAt:string):MaterialEvidence|null{
 const {kind}=input;
 if(!['LAB','CHEMICAL','PHYSICAL','WASTE','EPD'].includes(kind))return null;
 const parameter=input.parameter.trim(),result=input.result.trim(),unit=input.unit.trim(),sourceRef=input.sourceRef.trim(),sampleRef=input.sampleRef.trim();
 if(!parameter||!result||!sourceRef||!sampleRef||[parameter,result,unit,sourceRef,sampleRef].some(v=>v.length>2000))return null;
 if(kind==='EPD'&&(!unit||!Number.isFinite(Number(result))||!/^[-+]?\d+(\.\d+)?([eE][-+]?\d+)?$/.test(result)||!/(?:A[1-5]|B[1-7]|C[1-4]|\bD\b)/i.test(parameter)))return null;
 if(kind==='WASTE'&&!/^\d{2} \d{2} \d{2}\*?$/.test(result))return null;
 return {id,kind,parameter,result,unit,sourceRef,sampleRef,recordedAt,status:'USER_PROVIDED'};
}
