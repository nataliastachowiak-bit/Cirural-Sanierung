export type Classification='unclassified'|'selftest'|'participant';
export type Entry={id:string;elapsedMs:number;outcome:string;answers:(string|number)[];correct:boolean|null;modules:string[];helpUses?:number};
export type Measurement={runId:string;caseId:string;version:string;entries:Entry[];rating:number|null;usability?:number|null;status:string;totalTaskMs:number};
export type ReviewRow={runId:string;receivedAt:string;source:string;classification:Classification;measurement:Measurement};
export function validationKpis(rows:ReviewRow[]){
 const eligible=rows.filter(r=>r.classification==='participant');
 const completed=eligible.filter(r=>r.measurement.status==='completed');
 const entries=eligible.flatMap(r=>r.measurement.entries);
 const helpMeasured=entries.filter(e=>typeof e.helpUses==='number');
 const helpTotal=helpMeasured.reduce((sum,e)=>sum+(e.helpUses??0),0);
 const correct=entries.filter(e=>e.correct===true).length;
 const wrong=entries.filter(e=>e.correct===false).length;
 const avg=(values:number[])=>values.length?values.reduce((a,b)=>a+b,0)/values.length:null;
 const feedback=(key:'rating'|'usability')=>eligible.flatMap(r=>{const n=r.measurement[key];return typeof n==='number'&&n>=1&&n<=5?[n]:[];});
 const usefulness=feedback('rating'), usability=feedback('usability');
 return {participants:eligible.length,completed:completed.length,aborted:eligible.length-completed.length,
 selftests:rows.filter(r=>r.classification==='selftest').length,unclassified:rows.filter(r=>r.classification==='unclassified').length,
 averageSeconds:avg(completed.map(r=>r.measurement.totalTaskMs/1000)),
 success:eligible.length?100*correct/(3*eligible.length):null,errorRate:correct+wrong?100*wrong/(correct+wrong):null,
 helpMeasured:helpMeasured.length,helpTotal:helpMeasured.length?helpTotal:null,helpRate:helpMeasured.length?100*helpMeasured.filter(e=>(e.helpUses??0)>0).length/helpMeasured.length:null,
 correct,wrong,skipped:entries.filter(e=>e.outcome==='skipped').length,
 usefulness:avg(usefulness),usefulnessN:usefulness.length,usability:avg(usability),usabilityN:usability.length};
}
