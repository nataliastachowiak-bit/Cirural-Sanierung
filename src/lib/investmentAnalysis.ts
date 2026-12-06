import type {Scenario} from '../types/resourceloop';
import {calculateScenarioCosts} from '../engine/calculations';
export interface InvestmentInputs {
 reservePct:number|null;
 baselineEnergyKwh:number|null;
 scenarioEnergyKwh:number|null;
 energyPriceEurKwh:number|null;
 baselineScenarioCostEur:number|null;
 sourceRef:string;
}
const finiteNonnegative=(x:unknown):x is number=>typeof x==='number'&&Number.isFinite(x)&&x>=0;
const money=(x:number)=>Number.isFinite(x)&&Math.abs(x)<=1e9?Math.round(x*100)/100:null;
export function analyzeInvestment(scenario:Scenario,input:InvestmentInputs){
 const net=calculateScenarioCosts(scenario).totalNetEur;
 const documented=Boolean(input.sourceRef.trim());
 const reserve=net!==null&&documented&&finiteNonnegative(input.reservePct)&&input.reservePct<=100?money(net*input.reservePct/100):null;
 const budget=net!==null&&reserve!==null?money(net+reserve):null;
 const energySavingsKwh=documented&&finiteNonnegative(input.baselineEnergyKwh)&&finiteNonnegative(input.scenarioEnergyKwh)?input.baselineEnergyKwh-input.scenarioEnergyKwh:null;
 const annualSavingsEur=energySavingsKwh!==null&&finiteNonnegative(input.energyPriceEurKwh)?money(energySavingsKwh*input.energyPriceEurKwh):null;
 const incrementalInvestmentEur=budget!==null&&documented&&finiteNonnegative(input.baselineScenarioCostEur)?money(budget-input.baselineScenarioCostEur):null;
 const raw=incrementalInvestmentEur!==null&&incrementalInvestmentEur>=0&&annualSavingsEur!==null&&annualSavingsEur>0?incrementalInvestmentEur/annualSavingsEur:null;
 const simpleEnergyPaybackYears=raw!==null&&Number.isFinite(raw)&&raw<=1e6?Math.round(raw*100)/100:null;
 return {net,reserve,budget,energySavingsKwh,annualSavingsEur,incrementalInvestmentEur,simpleEnergyPaybackYears};
}
