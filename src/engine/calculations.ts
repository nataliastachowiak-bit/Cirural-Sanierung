import type {
  CalculationTrace,
  Component,
  CostItem,
  DataQualityStatus,
  LengthUnit,
  MaterialLayer,
  McdaWeights,
  Project,
  Scenario,
  TechnicalStatus,
} from '../types/resourceloop';

export interface ComponentQuantityResult {
  valid: boolean;
  errors: string[];
  grossAreaSingleM2: number | null;
  netAreaSingleM2: number | null;
  totalGrossAreaM2: number | null;
  totalNetAreaM2: number | null;
  totalVolumeM3: number | null;
  totalMassKg: number | null;
  massCompleteness: 'COMPLETE' | 'PARTIAL' | 'UNKNOWN';
  layerResults: Array<{
    layerId: string;
    materialName: string;
    thicknessM: number | null;
    volumeM3: number | null;
    massKg: number | null;
    gwpTotalKgCo2e: number | null;
    warnings: string[];
    traces: CalculationTrace[];
  }>;
  traces: CalculationTrace[];
}

export function convertLengthToMeters(value: number, unit: LengthUnit): { meters: number | null; error?: string } {
  if (!Number.isFinite(value) || value < 0) {
    return { meters: null, error: 'Längen- oder Dickenangaben dürfen nicht negativ oder ungültig sein.' };
  }
  switch (unit) {
    case 'm':
      return { meters: value };
    case 'cm':
      return { meters: value / 100 };
    case 'mm':
      return { meters: value / 1000 };
    default:
      return { meters: null, error: `Ungültige Längeneinheit: ${String(unit)}` };
  }
}

export function calculateComponentQuantities(component: Component): ComponentQuantityResult {
  const errors: string[] = [];
  const traces: CalculationTrace[] = [];

  const { lengthM, heightM, openingAreaM2, quantityCount, manualOverrideGrossAreaM2 } = component.dimensions;

  if (!Number.isFinite(quantityCount) || quantityCount <= 0) {
    errors.push('Anzahl der Bauteile muss größer als 0 sein.');
  }
  if (!Number.isFinite(lengthM) || lengthM < 0 || !Number.isFinite(heightM) || heightM < 0) {
    errors.push('Länge und Höhe dürfen nicht negativ sein.');
  }
  if (!Number.isFinite(openingAreaM2) || openingAreaM2 < 0) {
    errors.push('Öffnungsfläche darf nicht negativ sein.');
  }
  if (manualOverrideGrossAreaM2 !== undefined && (!Number.isFinite(manualOverrideGrossAreaM2) || manualOverrideGrossAreaM2 < 0)) {
    errors.push('Manuelle Bruttofläche darf nicht negativ sein.');
  }

  let grossAreaSingle: number | null = null;
  if (errors.length === 0) {
    grossAreaSingle =
      manualOverrideGrossAreaM2 !== undefined
        ? roundTo(manualOverrideGrossAreaM2, 4)
        : roundTo(lengthM * heightM, 4);

    traces.push({
      id: `trace-gross-${component.id}`,
      label: 'Bruttofläche (je Bauteil)',
      formula:
        manualOverrideGrossAreaM2 !== undefined
          ? 'Bruttofläche = Dokumentierte Bruttofläche'
          : 'Bruttofläche = Länge × Höhe',
      inputs:
        manualOverrideGrossAreaM2 !== undefined
          ? [{ name: 'Bruttofläche (dokumentiert)', value: manualOverrideGrossAreaM2, unit: 'm²', status: 'USER_PROVIDED' }]
          : [
              { name: 'Länge', value: lengthM, unit: 'm', status: 'USER_PROVIDED' },
              { name: 'Höhe', value: heightM, unit: 'm', status: 'USER_PROVIDED' },
            ],
      result: grossAreaSingle,
      unit: 'm²',
      status: 'CALCULATED',
      warnings: [],
    });
  }

  let netAreaSingle: number | null = null;
  if (grossAreaSingle !== null && Number.isFinite(openingAreaM2) && openingAreaM2 >= 0) {
    if (openingAreaM2 > grossAreaSingle) {
      errors.push(
        `Geometrisch unmöglich: Öffnungsfläche (${openingAreaM2} m²) ist größer als die Bruttofläche (${grossAreaSingle} m²).`
      );
    } else {
      netAreaSingle = roundTo(grossAreaSingle - openingAreaM2, 4);
      traces.push({
        id: `trace-net-${component.id}`,
        label: 'Nettofläche (je Bauteil)',
        formula: 'Nettofläche = Bruttofläche − Öffnungsfläche',
        inputs: [
          { name: 'Bruttofläche', value: grossAreaSingle, unit: 'm²', status: 'CALCULATED' },
          { name: 'Öffnungsfläche', value: openingAreaM2, unit: 'm²', status: 'USER_PROVIDED' },
        ],
        result: netAreaSingle,
        unit: 'm²',
        status: 'CALCULATED',
        warnings: [],
      });
    }
  }

  if (errors.length > 0 || grossAreaSingle === null || netAreaSingle === null) {
    return {
      valid: false,
      errors,
      grossAreaSingleM2: grossAreaSingle,
      netAreaSingleM2: netAreaSingle,
      totalGrossAreaM2: null,
      totalNetAreaM2: null,
      totalVolumeM3: null,
      totalMassKg: null,
      massCompleteness: 'UNKNOWN',
      layerResults: [],
      traces,
    };
  }

  const totalGrossAreaM2 = roundTo(grossAreaSingle * quantityCount, 4);
  const totalNetAreaM2 = roundTo(netAreaSingle * quantityCount, 4);

  if (quantityCount !== 1) {
    traces.push({
      id: `trace-net-total-${component.id}`,
      label: 'Gesamt-Nettofläche',
      formula: 'Gesamt-Nettofläche = Nettofläche × Anzahl',
      inputs: [
        { name: 'Nettofläche', value: netAreaSingle, unit: 'm²', status: 'CALCULATED' },
        { name: 'Anzahl', value: quantityCount, unit: 'Stk', status: 'USER_PROVIDED' },
      ],
      result: totalNetAreaM2,
      unit: 'm²',
      status: 'CALCULATED',
      warnings: [],
    });
  }

  let totalVolumeM3 = 0;
  let hasAnyValidVolume = false;
  let totalMassKg = 0;
  let missingMassLayers = 0;
  let validMassLayers = 0;

  const layerResults = component.layers.map((layer: MaterialLayer) => {
    const layerWarnings: string[] = [];
    const layerTraces: CalculationTrace[] = [];

    const conv = convertLengthToMeters(layer.thicknessValue, layer.thicknessUnit);
    if (conv.error || conv.meters === null) {
      errors.push(`${layer.materialName}: ${conv.error}`);
      layerWarnings.push(conv.error ?? 'Ungültige Dicke');
      missingMassLayers++;
      return {
        layerId: layer.id,
        materialName: layer.materialName,
        thicknessM: null,
        volumeM3: null,
        massKg: null,
        gwpTotalKgCo2e: null,
        warnings: layerWarnings,
        traces: layerTraces,
      };
    }

    const thicknessM = conv.meters;
    const volumeM3 = roundTo(totalNetAreaM2 * thicknessM, 5);
    hasAnyValidVolume = true;
    totalVolumeM3 += volumeM3;

    layerTraces.push({
      id: `trace-vol-${layer.id}`,
      label: `Volumen (${layer.materialName})`,
      formula: 'Volumen = Nettofläche × Materialdicke',
      inputs: [
        { name: 'Gesamt-Nettofläche', value: totalNetAreaM2, unit: 'm²', status: 'CALCULATED' },
        {
          name: 'Materialdicke',
          value: `${layer.thicknessValue} ${layer.thicknessUnit} (= ${thicknessM} m)`,
          unit: 'm',
          status: 'USER_PROVIDED',
        },
      ],
      result: volumeM3,
      unit: 'm³',
      status: 'CALCULATED',
      warnings: [],
    });

    let massKg: number | null = null;
    if (
      layer.densityKgM3 === null ||
      layer.densityKgM3 === undefined ||
      !Number.isFinite(layer.densityKgM3) ||
      layer.densityKgM3 <= 0 ||
      layer.densityStatus === 'UNKNOWN'
    ) {
      missingMassLayers++;
      layerWarnings.push(
        `Keine dokumentierte Rohdichte für „${layer.materialName}“ — Masse wird nicht berechnet.`
      );
      layerTraces.push({
        id: `trace-mass-${layer.id}`,
        label: `Masse (${layer.materialName})`,
        formula: 'Masse = Volumen × dokumentierte Rohdichte',
        inputs: [
          { name: 'Volumen', value: volumeM3, unit: 'm³', status: 'CALCULATED' },
          { name: 'Rohdichte', value: null, unit: 'kg/m³', status: 'UNKNOWN' },
        ],
        result: null,
        unit: 'kg',
        status: 'UNKNOWN',
        warnings: layerWarnings,
      });
    } else {
      massKg = roundTo(volumeM3 * layer.densityKgM3, 2);
      totalMassKg += massKg;
      validMassLayers++;
      layerTraces.push({
        id: `trace-mass-${layer.id}`,
        label: `Masse (${layer.materialName})`,
        formula: 'Masse = Volumen × dokumentierte Rohdichte',
        inputs: [
          { name: 'Volumen', value: volumeM3, unit: 'm³', status: 'CALCULATED' },
          { name: 'Rohdichte', value: layer.densityKgM3, unit: 'kg/m³', status: layer.densityStatus },
        ],
        result: massKg,
        unit: 'kg',
        status: 'CALCULATED',
        warnings: [],
      });
    }

    let gwpTotalKgCo2e: number | null = null;
    if (massKg !== null && Number.isFinite(massKg) && layer.gwpFactorKgCo2ePerKg !== null && Number.isFinite(layer.gwpFactorKgCo2ePerKg) && ['VERIFIED','SOURCE_DATA','USER_PROVIDED'].includes(layer.gwpStatus) && layer.gwpBoundary?.trim()) {
      const value = roundTo(massKg * layer.gwpFactorKgCo2ePerKg, 2);
      if (Number.isFinite(value)) gwpTotalKgCo2e = value;
    } else {
      layerWarnings.push('GWP nicht berechnet: Faktor, Systemgrenze oder belastbarer Datenstatus fehlt.');
    }

    return {
      layerId: layer.id,
      materialName: layer.materialName,
      thicknessM,
      volumeM3,
      massKg,
      gwpTotalKgCo2e,
      warnings: layerWarnings,
      traces: layerTraces,
    };
  });

  const massCompleteness: ComponentQuantityResult['massCompleteness'] =
    component.layers.length === 0 || validMassLayers === 0
      ? 'UNKNOWN'
      : missingMassLayers === 0
      ? 'COMPLETE'
      : 'PARTIAL';

  return {
    valid: errors.length === 0,
    errors,
    grossAreaSingleM2: grossAreaSingle,
    netAreaSingleM2: netAreaSingle,
    totalGrossAreaM2,
    totalNetAreaM2,
    totalVolumeM3: hasAnyValidVolume ? roundTo(totalVolumeM3, 5) : null,
    totalMassKg: validMassLayers > 0 ? roundTo(totalMassKg, 2) : null,
    massCompleteness,
    layerResults,
    traces,
  };
}

export interface ScenarioCostSummary {
  totalNetEur: number | null;
  totalGrossEur: number | null;
  vatAmountEur: number | null;
  knownNetSumEur: number;
  missingPositionsCount: number;
  missingPositionsLabels: string[];
  completenessPct: number;
  isComplete: boolean;
  lifecycleCostNetEur: number | null;
  sensitivityRangeEur: {
    lowNetEur: number | null;
    highNetEur: number | null;
  };
  itemBreakdown: Array<{
    item: CostItem;
    lineNetEur: number | null;
    formula: string;
  }>;
}

// Conservative demonstrator limit: 1 billion EUR per calculation, keeping cents within safe integer range.
const MAX_COST_EUR = 1_000_000_000;
function validMoney(value:unknown):value is number {
  return typeof value==='number' && Number.isFinite(value) && value>=0 && value<=MAX_COST_EUR;
}
function boundedMoney(value:number):number|null {
  return Number.isFinite(value) && Math.abs(value)<=MAX_COST_EUR ? roundTo(value,2) : null;
}
export function calculateScenarioCosts(scenario: Scenario): ScenarioCostSummary {
  let knownNetSum = 0;
  let missingCount = 0;
  const missingLabels: string[] = [];
  let lowSum = 0;
  let highSum = 0;
  let sensitivityValid = true;
  const acceptedStatuses = ['VERIFIED','SOURCE_DATA','USER_PROVIDED','CALCULATED'];
  const itemBreakdown = scenario.costItems.map((item) => {
    const validQty = item.quantity !== null && Number.isFinite(item.quantity) && item.quantity >= 0;
    const validPrice = validMoney(item.unitPriceNetEur) && acceptedStatuses.includes(item.status)
      && (item.unitPriceNetEur !== 0 || item.status === 'VERIFIED' || Boolean(item.sourceNote?.trim()));
    const raw = validQty && validPrice ? (item.quantity as number)*(item.unitPriceNetEur as number) : NaN;
    const line = boundedMoney(raw);
    if (line === null || boundedMoney(knownNetSum + line) === null) {
      missingCount++;
      missingLabels.push(item.label);
      return { item, lineNetEur: null, formula: 'UNKNOWN / ungültiger Betrag oder Berechnungsgrenze überschritten' };
    }
    knownNetSum = roundTo(knownNetSum + line,2);
    const uncertainty=item.uncertaintyPct;
    if (typeof uncertainty !== 'number' || !Number.isFinite(uncertainty) || uncertainty<0 || uncertainty>100) {
      sensitivityValid=false;
    } else {
      const delta=uncertainty/100;
      lowSum+=line*(1-delta);
      highSum+=line*(1+delta);
    }
    return {item,lineNetEur:line,formula:`${item.quantity} ${item.unit} × ${item.unitPriceNetEur?.toFixed(2)} € = ${line.toFixed(2)} €`};
  });
  const totalCount=scenario.costItems.length;
  const completenessPct=totalCount===0?0:Math.round((totalCount-missingCount)/totalCount*100);
  const isComplete=totalCount>0&&missingCount===0;
  const totalNetEur=isComplete?knownNetSum:null;
  const vat=scenario.vatRatePct;
  const vatAmountEur=totalNetEur!==null&&Number.isFinite(vat)&&vat>=0&&vat<=100?boundedMoney(totalNetEur*vat/100):null;
  const totalGrossEur=totalNetEur!==null&&vatAmountEur!==null?boundedMoney(totalNetEur+vatAmountEur):null;
  let lifecycleCostNetEur:number|null=null;
  const n=scenario.analysisHorizonYears;
  const rate=scenario.discountRatePct;
  if(totalNetEur!==null && validMoney(scenario.annualMaintenanceEur) && validMoney(scenario.documentedResidualValueEur)
    && Number.isInteger(n)&&n>=1&&n<=100 && Number.isFinite(rate)&&rate>=0&&rate<=100){
    const r=rate/100;
    let pvMaint=0;
    for(let yr=1;yr<=n;yr++)pvMaint+=scenario.annualMaintenanceEur/Math.pow(1+r,yr);
    const pvResidual=scenario.documentedResidualValueEur/Math.pow(1+r,n);
    lifecycleCostNetEur=boundedMoney(totalNetEur+pvMaint-pvResidual);
  }
  const low=isComplete&&sensitivityValid?boundedMoney(lowSum):null;
  const high=isComplete&&sensitivityValid?boundedMoney(highSum):null;
  return {totalNetEur,totalGrossEur,vatAmountEur,knownNetSumEur:knownNetSum,missingPositionsCount:missingCount,missingPositionsLabels:missingLabels,completenessPct,isComplete,lifecycleCostNetEur,sensitivityRangeEur:{lowNetEur:low!==null&&high!==null?low:null,highNetEur:low!==null&&high!==null?high:null},itemBreakdown};
}

export interface McdaEvaluationRow {
  scenarioId: string;
  strategyCode: Scenario['strategyCode'];
  name: string;
  isCircular: boolean;
  technicalStatus: TechnicalStatus;
  excludedOrBlocked: boolean;
  missingCriticalCriteria: string[];
  normalizedScore: number | null; // null if excluded OR critical criteria missing
  rank: number | null;
  dimensionScores: {
    technical: number | null;
    economic: number | null;
    environmental: number | null;
    resourcePotential: number | null;
    timeEffort: number | null;
    dataQuality: number | null;
  };
}

export function evaluateMcdaScenarios(
 scenarios: Scenario[], weights: McdaWeights
): {canProduceFinalRanking:boolean;blockingReasons:string[];rows:McdaEvaluationRow[]} {
 const keys=['technicalSuitability','economicViability','environmentalImpact','resourcePotential','timeEffort','dataQuality'] as const;
 const weightSum=keys.reduce((sum,key)=>sum+weights[key],0);
 const validWeights=keys.every(key=>Number.isFinite(weights[key])&&weights[key]>=0&&weights[key]<=100)&&Number.isFinite(weightSum)&&weightSum>0;
 const blockingReasons:string[]=[];
 if(!validWeights)blockingReasons.push('MCDA-Gewichte müssen endlich, nicht negativ und insgesamt größer als null sein.');
 const accepted=['VERIFIED','SOURCE_DATA','USER_PROVIDED','CALCULATED'];
 const finite=(v:unknown):v is number=>typeof v==='number'&&Number.isFinite(v)&&Math.abs(v)<=1e15;
 const excluded=(s:Scenario)=>s.overallTechnicalStatus==='EXCLUDED'||s.technicalConstraints.some(c=>c.status==='EXCLUDED');
 const technicalReady=(s:Scenario)=>s.overallTechnicalStatus==='PASSED'&&s.technicalConstraints.every(c=>c.status==='PASSED');
 const preliminary=scenarios.map(s=>{
  const cost=calculateScenarioCosts(s);
  const env=s.environmentalImpact;
  const missing:string[]=[];
  if(!technicalReady(s))missing.push('Technische Freigabe bzw. Auflagenprüfung fehlt');
  if(cost.totalNetEur===null)missing.push('Vollständige Nettokosten fehlen');
  if(!accepted.includes(env.status)||!finite(env.ghgEmissionsKgCo2e)||!env.systemBoundary?.trim()||!env.functionalEquivalenceNote?.trim()||!finite(env.serviceLifeYears)||env.serviceLifeYears<=0)missing.push('Vergleichbare Umweltbilanz, Systemgrenze oder Nutzungsdauer fehlt');
  if(!accepted.includes(env.status)||!finite(env.preservedMaterialKg)||env.preservedMaterialKg<0)missing.push('Belastbare Materialerhaltungsdaten fehlen');
  if(validWeights&&weights.timeEffort>0&&(!finite(s.documentedDurationDays)||s.documentedDurationDays<0||!s.durationSource?.trim()))missing.push('Dokumentierter Zeitaufwand fehlt');
  return {s,cost,missing,excluded:excluded(s)};
 });
 const candidates=preliminary.filter(x=>!x.excluded);
 const eligible=candidates.filter(x=>x.missing.length===0);
 const comparable=eligible.length>0&&new Set(eligible.map(x=>JSON.stringify([x.s.projectId,x.s.componentId,x.s.environmentalImpact.systemBoundary?.trim().toUpperCase(),x.s.environmentalImpact.functionalEquivalenceNote.trim(),x.s.environmentalImpact.serviceLifeYears]))).size===1;
 if(eligible.length&&!comparable)blockingReasons.push('Systemgrenzen, funktionale Bezugsgröße, Nutzungsdauer oder Bauteil unterscheiden sich.');
 if(candidates.some(x=>x.missing.length))blockingReasons.push('Mindestens eine nicht ausgeschlossene Variante hat offene kritische Kriterien.');
 if(new Set(scenarios.map(s=>s.id)).size!==scenarios.length)blockingReasons.push('Doppelte Varianten-ID.');
 if(eligible.length<2)blockingReasons.push('Mindestens zwei vergleichbare freigegebene Varianten erforderlich.');
 const normalize=(value:number,values:number[],lowerBetter:boolean)=>{
  if(!values.length)return null;
  const min=Math.min(...values),max=Math.max(...values);
  return min===max?100:roundTo((lowerBetter?(max-value)/(max-min):(value-min)/(max-min))*100,1);
 };
 const rows:McdaEvaluationRow[]=preliminary.map(x=>{
  const {s,cost,missing}=x;
  const usable=!x.excluded&&missing.length===0&&comparable;
  const technical=technicalReady(s)?100:null;
  const economic=usable?normalize(cost.totalNetEur!,eligible.map(y=>y.cost.totalNetEur!),true):null;
  const environmental=usable?normalize(s.environmentalImpact.ghgEmissionsKgCo2e!,eligible.map(y=>y.s.environmentalImpact.ghgEmissionsKgCo2e!),true):null;
  const resourcePotential=usable?normalize(s.environmentalImpact.preservedMaterialKg!,eligible.map(y=>y.s.environmentalImpact.preservedMaterialKg!),false):null;
  const timeEffort=usable&&validWeights&&weights.timeEffort>0?normalize(s.documentedDurationDays!,eligible.map(y=>y.s.documentedDurationDays!),true):null;
  const dataQuality=usable?roundTo((cost.completenessPct+(s.environmentalImpact.status==='VERIFIED'?100:70)+(s.technicalConstraints.length?100:70))/3,1):null;
  const scores=[technical,economic,environmental,resourcePotential,timeEffort,dataQuality];
  const normalizedScore=usable&&validWeights&&scores.every((v,i)=>weights[keys[i]]===0||v!==null)?roundTo(scores.reduce<number>((sum,v,i)=>sum+(v??0)*weights[keys[i]],0)/weightSum,1):null;
  return {scenarioId:s.id,strategyCode:s.strategyCode,name:s.name,isCircular:s.isCircular,technicalStatus:s.overallTechnicalStatus,excludedOrBlocked:x.excluded||!technicalReady(s),missingCriticalCriteria:missing,normalizedScore,rank:null,dimensionScores:{technical,economic,environmental,resourcePotential,timeEffort,dataQuality}};
 });
 const canProduceFinalRanking=blockingReasons.length===0&&rows.filter(r=>r.normalizedScore!==null).length>=2;
 if(canProduceFinalRanking){
  const ranked=rows.filter(r=>r.normalizedScore!==null).sort((a,b)=>b.normalizedScore!-a.normalizedScore!);
  ranked.forEach((row,i)=>{row.rank=i>0&&row.normalizedScore===ranked[i-1].normalizedScore?ranked[i-1].rank:i+1;});
 }
 return {canProduceFinalRanking,blockingReasons,rows};
}

export interface DataQualityMetrics {
  completenessPct: number;
  documentedSourcesPct: number;
  unconfirmedAiHypothesesCount: number;
  conflictCount: number;
  criticalDataGapsCount: number;
  openExpertProofsCount: number;
  statusBreakdown: Record<DataQualityStatus, number>;
}

export function evaluateProjectDataQuality(project: Project): DataQualityMetrics {
  const statusBreakdown: Record<DataQualityStatus, number> = {
    VERIFIED: 0,
    SOURCE_DATA: 0,
    USER_PROVIDED: 0,
    CALCULATED: 0,
    AI_HYPOTHESIS: 0,
    CONFLICT: 0,
    UNKNOWN: 0,
  };

  let totalMandatorySlots = 0;
  let filledMandatorySlots = 0;
  let documentedSourceSlots = 0;
  let unconfirmedAiHypothesesCount = 0;
  let conflictCount = 0;
  let criticalDataGapsCount = 0;
  let openExpertProofsCount = 0;

  // A documented source must belong to a usable mandatory slot. Observations are
  // tracked separately and cannot inflate the mandatory-slot denominator.
  const usable=(status:DataQualityStatus)=>!['UNKNOWN','CONFLICT','AI_HYPOTHESIS'].includes(status);
  const slot=(filled:boolean,status:DataQualityStatus,hasSource=false)=>{
    totalMandatorySlots++;
    const effective=filled?status:'UNKNOWN';
    statusBreakdown[effective]++;
    if(filled&&usable(status)){
      filledMandatorySlots++;
      if(hasSource)documentedSourceSlots++;
    }else criticalDataGapsCount++;
    if(status==='CONFLICT')conflictCount++;
  };
  project.buildings.forEach((b) => {
    const slots: Array<{ filled: boolean; status: DataQualityStatus; hasSource: boolean }> = [
      {
        filled: b.location.latitude !== null && b.location.longitude !== null,
        status: b.location.geocodingStatus === 'VERIFIED' ? 'SOURCE_DATA' : 'UNKNOWN',
        hasSource: Boolean(b.location.geocodingSource),
      },
      {
        filled: b.profile.constructionYear !== null,
        status: b.profile.constructionYear !== null ? 'USER_PROVIDED' : 'UNKNOWN',
        hasSource: false,
      },
      {
        filled: b.geometry.footprintAreaM2 !== null,
        status: b.geometry.status,
        hasSource: Boolean(b.geometry.sourceLabel),
      },
      {
        filled: b.profile.knownConstructionType.value !== null,
        status: b.profile.knownConstructionType.status,
        hasSource: Boolean(b.profile.knownConstructionType.sourceLabel),
      },
    ];
    slots.forEach(s=>slot(s.filled,s.status,s.hasSource));

    b.climateRisks.forEach((r) => {
      if (r.availabilityStatus !== 'AVAILABLE' || r.hazardClass === 'UNKNOWN') {
        criticalDataGapsCount++;
      }
    });
  });

  project.components.forEach((c) => {
    const manufacturer=Boolean(c.manufacturer.trim())&&!/^(unknown|unbekannt)$/i.test(c.manufacturer.trim());
    const year=c.installationYear!==null&&Number.isInteger(c.installationYear)&&c.installationYear>0;
    const geometry=calculateComponentQuantities(c).valid;
    slot(manufacturer,'USER_PROVIDED');
    slot(year,'USER_PROVIDED');
    slot(geometry,'USER_PROVIDED');
    slot(c.layers.length>0,'USER_PROVIDED');

    c.layers.forEach((l) => {
      slot(l.densityKgM3!==null&&Number.isFinite(l.densityKgM3)&&l.densityKgM3>0,l.densityStatus,Boolean(l.densitySource?.trim()));
      if (l.gwpStatus === 'UNKNOWN') {
        criticalDataGapsCount++;
      }
    });

    Object.values(c.observations).forEach((obs) => {
      statusBreakdown[obs.status]++;
      if (obs.status === 'CONFLICT') conflictCount++;
      // Observation sources do not count as mandatory-slot sources.
    });

    c.hypotheses.forEach((h) => {
      if (h.status === 'UNCONFIRMED_AI') {
        unconfirmedAiHypothesesCount++;
        statusBreakdown.AI_HYPOTHESIS++;
      }
    });

    openExpertProofsCount += c.openInspectionRequirements.length;
  });

  project.scenarios.forEach((s) => {
    s.costItems.forEach((ci) => {
      statusBreakdown[ci.status]++;
      if (ci.unitPriceNetEur === null || ci.status === 'UNKNOWN') {
        criticalDataGapsCount++;
      }
    });
    s.technicalConstraints.forEach((tc) => {
      if (tc.status === 'EXPERT_REVIEW_REQUIRED' || tc.status === 'UNKNOWN') {
        openExpertProofsCount++;
      }
    });
  });

  const completenessPct =
    totalMandatorySlots === 0 ? 0 : Math.round((filledMandatorySlots / totalMandatorySlots) * 100);
  const documentedSourcesPct =
    totalMandatorySlots === 0 ? 0 : Math.round((documentedSourceSlots / totalMandatorySlots) * 100);

  return {
    completenessPct,
    documentedSourcesPct,
    unconfirmedAiHypothesesCount,
    conflictCount,
    criticalDataGapsCount,
    openExpertProofsCount,
    statusBreakdown,
  };
}

export function roundTo(value: number, decimals: number): number {
  const factor = Math.pow(10, decimals);
  return Math.round((value + Number.EPSILON) * factor) / factor;
}
