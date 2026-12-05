import type { Building, CostItem, RiskItem, Scenario } from '../types/resourceloop';

export function environmentalCheckCandidates(building: Building): RiskItem[] {
 return [...building.climateRisks,...building.environmentalRisks];
}
export function environmentalCheckCostId(buildingId:string,riskId:string):string {
 return 'environment-check:'+encodeURIComponent(buildingId)+':'+encodeURIComponent(riskId);
}
export function addEnvironmentalCheck(scenario:Scenario,building:Building,risk:RiskItem):Scenario {
 if(!environmentalCheckCandidates(building).some(r=>r.id===risk.id)) return scenario;
 const id=environmentalCheckCostId(building.id,risk.id);
 if(scenario.costItems.some(c=>c.id===id)) return scenario;
 const item:CostItem={id,category:'SURVEY',label:'Umweltprüfung: '+risk.label,quantity:1,unit:'Psch',unitPriceNetEur:null,status:'UNKNOWN',sourceNote:risk.sourceName+' | '+risk.recommendedExpertCheck+' | Preisnachweis ausstehend; Umfang und Zuordnung fachlich prüfen.'};
 return {...scenario,costItems:[...scenario.costItems,item],requiredTests:[...new Set([...scenario.requiredTests,risk.recommendedExpertCheck])]};
}
