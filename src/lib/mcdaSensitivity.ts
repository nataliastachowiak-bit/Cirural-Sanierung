import type {Scenario,McdaWeights} from '../types/resourceloop';
import {evaluateMcdaScenarios} from '../engine/calculations';
export function evaluateSensitivity(scenarios:Scenario[],base:McdaWeights){
 const profiles:{name:string;weights:McdaWeights}[]=[
 {name:'Aktuelle Gewichtung',weights:{...base}},
 {name:'Wirtschaftlichkeit',weights:{technicalSuitability:15,economicViability:40,environmentalImpact:10,resourcePotential:10,timeEffort:10,dataQuality:15}},
 {name:'Klimaschutz',weights:{technicalSuitability:15,economicViability:10,environmentalImpact:40,resourcePotential:15,timeEffort:5,dataQuality:15}},
 {name:'Ressourcenerhalt',weights:{technicalSuitability:15,economicViability:10,environmentalImpact:15,resourcePotential:40,timeEffort:5,dataQuality:15}}
 ];
 const results=profiles.map(p=>{const evaluation=evaluateMcdaScenarios(scenarios,p.weights);return {...p,available:evaluation.canProduceFinalRanking,blockingReasons:evaluation.blockingReasons,winners:evaluation.canProduceFinalRanking?evaluation.rows.filter(r=>r.rank===1).map(r=>({id:r.scenarioId,name:r.name,score:r.normalizedScore})):[]};});
 const allAvailable=results.every(p=>p.available);
 const winnerSets=results.map(p=>JSON.stringify(p.winners.map(w=>w.id).sort()));
 const stable=allAvailable?new Set(winnerSets).size===1:null;
 return {results,stable};
}
