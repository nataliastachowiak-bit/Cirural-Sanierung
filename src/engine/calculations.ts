import { epdFactor } from './materialEvidence';
import { lineRange,validPriceDate,safeCents } from './economics';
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

// Reject overflow and values beyond the safe integer range at the displayed precision.
function safeQuantityRound(value:number,decimals:number):number|null{
  const scaled=(value+Number.EPSILON)*10**decimals;
  return Number.isFinite(value)&&Number.isSafeInteger(Math.round(scaled))?roundTo(value,decimals):null;
}
export function calculateComponentQuantities(component: Component): ComponentQuantityResult {
  const errors: string[] = [];
  const traces: CalculationTrace[] = [];

  const { lengthM, heightM, openingAreaM2, quantityCount, manualOverrideGrossAreaM2 } = component.dimensions;

  if (!Number.isSafeInteger(quantityCount) || quantityCount <= 0) {
    errors.push('Anzahl der Bauteile muss eine positive, sicher darstellbare Ganzzahl sein.');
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
        ? safeQuantityRound(manualOverrideGrossAreaM2, 4)
        : safeQuantityRound(lengthM * heightM, 4);
    if(grossAreaSingle===null)errors.push('Bruttofläche außerhalb des sicheren Rechenbereichs.');

    if(grossAreaSingle!==null)traces.push({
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

  const totalGrossAreaM2 = safeQuantityRound(grossAreaSingle * quantityCount, 4);
  const totalNetAreaM2 = safeQuantityRound(netAreaSingle * quantityCount, 4);
  if(totalGrossAreaM2===null||totalNetAreaM2===null){
    errors.push('Gesamtfläche außerhalb des sicheren Rechenbereichs.');
    return {valid:false,errors,grossAreaSingleM2:grossAreaSingle,netAreaSingleM2:netAreaSingle,totalGrossAreaM2:null,totalNetAreaM2:null,totalVolumeM3:null,totalMassKg:null,massCompleteness:'UNKNOWN',layerResults:[],traces};
  }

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
    const volumeM3 = safeQuantityRound(totalNetAreaM2 * thicknessM, 5);
    if(volumeM3===null){
      const warning='Volumen außerhalb des sicheren Rechenbereichs.';
      errors.push(layer.materialName+': '+warning);layerWarnings.push(warning);missingMassLayers++;
      return {layerId:layer.id,materialName:layer.materialName,thicknessM,volumeM3:null,massKg:null,gwpTotalKgCo2e:null,warnings:layerWarnings,traces:layerTraces};
    }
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
      !['VERIFIED','SOURCE_DATA','USER_PROVIDED','CALCULATED'].includes(layer.densityStatus)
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
      massKg = safeQuantityRound(volumeM3 * layer.densityKgM3, 2);
      if(massKg===null){
        const warning='Masse außerhalb des sicheren Rechenbereichs.';
        errors.push(layer.materialName+': '+warning);layerWarnings.push(warning);missingMassLayers++;
      }else{
        totalMassKg += massKg;validMassLayers++;
      }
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
        status: massKg===null?'UNKNOWN':'CALCULATED',
        warnings: massKg===null?layerWarnings:[],
      });
    }

    let gwpTotalKgCo2e: number | null = null;
    const documentedFactor=epdFactor(layer.epdEvidence);
    if (massKg !== null && documentedFactor !== null) {
      gwpTotalKgCo2e = safeQuantityRound(massKg * documentedFactor, 2);
      if(gwpTotalKgCo2e===null){const warning='GWP außerhalb des sicheren Rechenbereichs.';errors.push(layer.materialName+': '+warning);layerWarnings.push(warning);}
    } else { layerWarnings.push('GWP UNKNOWN – gültiger, zugeordneter EPD-/ÖKOBAUDAT-Datensatz erforderlich.'); }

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

  const roundedMass=validMassLayers>0?safeQuantityRound(totalMassKg,2):null;
  const roundedVolume=hasAnyValidVolume?safeQuantityRound(totalVolumeM3,5):null;
  if(validMassLayers>0&&roundedMass===null)errors.push('Gesamtmasse außerhalb des sicheren Rechenbereichs.');
  if(hasAnyValidVolume&&roundedVolume===null)errors.push('Gesamtvolumen außerhalb des sicheren Rechenbereichs.');
  const massCompleteness: ComponentQuantityResult['massCompleteness'] =
    roundedMass===null || component.layers.length === 0 || validMassLayers === 0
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
    totalVolumeM3: roundedVolume,
    totalMassKg: roundedMass,
    massCompleteness,
    layerResults,
    traces,
  };
}

export interface ScenarioCostSummary {
  totalNetEur: number | null;
  totalGrossEur: number | null;
  vatAmountEur: number | null;
  knownNetSumEur: number | null;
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

export function calculateScenarioCosts(scenario: Scenario): ScenarioCostSummary {
  let knownNetSum = 0;
  let missingCount = 0;
  const missingLabels: string[] = [];
  let lowSum = 0;
  let highSum = 0;
  let rangesComplete=true;
  const itemCounts=new Map<string,number>();
  for(const item of scenario.costItems)itemCounts.set(item.id,(itemCounts.get(item.id)??0)+1);

  const itemBreakdown = scenario.costItems.map((item) => {
    const duplicate=(itemCounts.get(item.id)??0)>1;
    const validQty = !duplicate && !!item.id?.trim() && !!item.label?.trim() && !!item.unit?.trim() && item.quantity !== null && Number.isFinite(item.quantity) && item.quantity >= 0;
    const validPrice =
      item.unitPriceNetEur !== null &&
      Number.isFinite(item.unitPriceNetEur) &&
      item.unitPriceNetEur >= 0 &&
      ['VERIFIED','SOURCE_DATA','USER_PROVIDED','CALCULATED'].includes(item.status) &&
      !!item.sourceNote?.trim() && (!item.priceDate||validPriceDate(item.priceDate)) &&
      Number.isFinite((item.quantity??0)*item.unitPriceNetEur);

    const lineNet=validQty&&validPrice?safeCents((item.quantity as number)*(item.unitPriceNetEur as number)):null;
    if (lineNet===null) {
      missingCount++;
      missingLabels.push(item.label);
      return {
        item,
        lineNetEur: null,
        formula: `${item.quantity ?? '?'} ${item.unit} × ${item.unitPriceNetEur ?? 'UNBEKANNT'} €`,
      };
    }

    knownNetSum += lineNet;
    const range=lineRange(lineNet,item.uncertaintyPct);
    if(range){lowSum+=range.low;highSum+=range.high;}else rangesComplete=false;

    return {
      item,
      lineNetEur: lineNet,
      formula: `${item.quantity} ${item.unit} × ${item.unitPriceNetEur?.toFixed(2)} € = ${lineNet.toFixed(2)} €`,
    };
  });

  const totalCount = scenario.costItems.length;
  const completenessPct = totalCount === 0 ? 0 : Math.round(((totalCount - missingCount) / totalCount) * 100);
  const knownTotal=safeCents(knownNetSum);
  if(knownTotal===null)missingLabels.push('Teilsumme außerhalb des sicheren Rechenbereichs');
  const isComplete = totalCount > 0 && missingCount === 0 && knownTotal!==null;

  const totalNetEur = isComplete ? knownTotal : null;
  const vatAmountEur = totalNetEur !== null && Number.isFinite(scenario.vatRatePct) && scenario.vatRatePct>=0 && scenario.vatRatePct<=100 ? safeCents(totalNetEur * (scenario.vatRatePct / 100)) : null;
  const totalGrossEur = totalNetEur !== null && vatAmountEur !== null ? safeCents(totalNetEur + vatAmountEur) : null;

  // Optional Lifecycle Cost: CapEx + PV(annualMaintenance) - PV(residualValue)
  let lifecycleCostNetEur: number | null = null;
  if (
    totalNetEur !== null &&
    scenario.annualMaintenanceEur !== null &&
    scenario.documentedResidualValueEur !== null &&
    Number.isFinite(scenario.annualMaintenanceEur) && scenario.annualMaintenanceEur>=0 &&
    Number.isFinite(scenario.documentedResidualValueEur) && scenario.documentedResidualValueEur>=0 &&
    Number.isFinite(scenario.discountRatePct) && scenario.discountRatePct>=0 && scenario.discountRatePct<=100 &&
    Number.isInteger(scenario.analysisHorizonYears) && scenario.analysisHorizonYears > 0 && scenario.analysisHorizonYears<=100
  ) {
    const r = scenario.discountRatePct / 100;
    const n = scenario.analysisHorizonYears;
    let pvMaint = 0;
    for (let yr = 1; yr <= n; yr++) {
      pvMaint += scenario.annualMaintenanceEur / Math.pow(1 + r, yr);
    }
    const pvResidual =
      scenario.documentedResidualValueEur !== null
        ? scenario.documentedResidualValueEur / Math.pow(1 + r, n)
        : 0;
    lifecycleCostNetEur = safeCents(totalNetEur + pvMaint - pvResidual);
  }

  return {
    totalNetEur,
    totalGrossEur,
    vatAmountEur,
    knownNetSumEur: knownTotal,
    missingPositionsCount: missingCount,
    missingPositionsLabels: missingLabels,
    completenessPct,
    isComplete,
    lifecycleCostNetEur,
    sensitivityRangeEur: {
      lowNetEur: isComplete && rangesComplete && safeCents(highSum)!==null ? safeCents(lowSum) : null,
      highNetEur: isComplete && rangesComplete && safeCents(lowSum)!==null ? safeCents(highSum) : null,
    },
    itemBreakdown,
  };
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
  scenarios: Scenario[],
  weights: McdaWeights
): {
  canProduceFinalRanking: boolean;
  blockingReasons: string[];
  rows: McdaEvaluationRow[];
} {
  const circularOrBench = scenarios;
  const costSummaries = new Map(circularOrBench.map((s) => [s.id, calculateScenarioCosts(s)]));

  const validNetCosts = circularOrBench
    .map((s) => costSummaries.get(s.id)?.totalNetEur)
    .filter((v): v is number => v !== null && v !== undefined && v > 0);
  const minCost = validNetCosts.length ? Math.min(...validNetCosts) : null;
  const maxCost = validNetCosts.length ? Math.max(...validNetCosts) : null;

  const validPreserved = circularOrBench
    .map((s) => s.environmentalImpact.preservedMaterialKg)
    .filter((v): v is number => v !== null && v >= 0);
  const maxPreserved = validPreserved.length ? Math.max(...validPreserved) : null;

  const validGhg = circularOrBench
    .map((s) => s.environmentalImpact.ghgEmissionsKgCo2e)
    .filter((v): v is number => v !== null);
  const minGhg = validGhg.length ? Math.min(...validGhg) : null;
  const maxGhg = validGhg.length ? Math.max(...validGhg) : null;

  const weightSum =
    weights.technicalSuitability +
    weights.economicViability +
    weights.environmentalImpact +
    weights.resourcePotential +
    weights.timeEffort +
    weights.dataQuality;

  const blockingReasons: string[] = [];

  const rows: McdaEvaluationRow[] = circularOrBench.map((s) => {
    const cost = costSummaries.get(s.id)!;
    const missingCritical: string[] = [];

    if (s.overallTechnicalStatus === 'UNKNOWN') {
      missingCritical.push('Technischer Status unbekannt');
    }
    if (!cost.isComplete) {
      missingCritical.push(`Fehlende Kostenpositionen (${cost.missingPositionsCount})`);
    }
    if (s.environmentalImpact.status === 'UNKNOWN' || s.environmentalImpact.ghgEmissionsKgCo2e === null) {
      missingCritical.push('Fehlende Umwelt-/CO₂e-Daten');
    }

    const techScoreMap: Record<TechnicalStatus, number | null> = {
      PASSED: 100,
      CONDITIONALLY_POSSIBLE: 70,
      EXPERT_REVIEW_REQUIRED: 45,
      EXCLUDED: 0,
      UNKNOWN: null,
    };

    const techScore = techScoreMap[s.overallTechnicalStatus];

    let econScore: number | null = null;
    if (cost.totalNetEur !== null && minCost !== null && maxCost !== null) {
      econScore = maxCost === minCost ? 100 : roundTo(((maxCost - cost.totalNetEur) / (maxCost - minCost)) * 80 + 20, 1);
    }

    let envScore: number | null = null;
    if (s.environmentalImpact.ghgEmissionsKgCo2e !== null && minGhg !== null && maxGhg !== null) {
      envScore =
        maxGhg === minGhg
          ? 100
          : roundTo(((maxGhg - s.environmentalImpact.ghgEmissionsKgCo2e) / (maxGhg - minGhg)) * 80 + 20, 1);
    }

    let resScore: number | null = null;
    if (s.environmentalImpact.preservedMaterialKg !== null && maxPreserved !== null && maxPreserved > 0) {
      resScore = roundTo((s.environmentalImpact.preservedMaterialKg / maxPreserved) * 100, 1);
    } else if (s.environmentalImpact.preservedMaterialKg === 0) {
      resScore = 0;
    }

    const timeEffortMap: Record<Scenario['strategyCode'], number> = {
      R1_KEEP: 95,
      R2_REPAIR_REUSE: 80,
      R3_REFURBISH: 60,
      R4_REMANUFACTURE: 40,
      R5_RECYCLE: 70,
      CONVENTIONAL_REPLACEMENT: 65,
    };
    const timeScore = timeEffortMap[s.strategyCode];

    const dataQualityScore = roundTo(
      (cost.completenessPct + (s.environmentalImpact.ghgEmissionsKgCo2e !== null ? 100 : 30) + (techScore !== null ? 100 : 20)) / 3,
      1
    );

    const isExcluded = s.overallTechnicalStatus === 'EXCLUDED';
    const hasMissing = missingCritical.length > 0;

    let normalizedScore: number | null = null;
    if (!isExcluded && !hasMissing && weightSum > 0 && techScore !== null && econScore !== null && envScore !== null && resScore !== null) {
      normalizedScore = roundTo(
        (techScore * weights.technicalSuitability +
          econScore * weights.economicViability +
          envScore * weights.environmentalImpact +
          resScore * weights.resourcePotential +
          timeScore * weights.timeEffort +
          dataQualityScore * weights.dataQuality) /
          weightSum,
        1
      );
    }

    return {
      scenarioId: s.id,
      strategyCode: s.strategyCode,
      name: s.name,
      isCircular: s.isCircular,
      technicalStatus: s.overallTechnicalStatus,
      excludedOrBlocked: isExcluded,
      missingCriticalCriteria: missingCritical,
      normalizedScore,
      rank: null,
      dimensionScores: {
        technical: techScore,
        economic: econScore,
        environmental: envScore,
        resourcePotential: resScore,
        timeEffort: timeScore,
        dataQuality: dataQualityScore,
      },
    };
  });

  const circularIncomplete = rows.filter((r) => r.isCircular && !r.excludedOrBlocked && r.missingCriticalCriteria.length > 0);
  if (circularIncomplete.length > 0) {
    blockingReasons.push(
      `${circularIncomplete.length} zirkuläre Strategie(n) weisen unbekannte kritische Kriterien auf — endgültige Rangfolge gesperrt.`
    );
  }

  const canProduceFinalRanking = circularIncomplete.length === 0 && rows.some((r) => r.normalizedScore !== null);

  if (canProduceFinalRanking) {
    const rankable = rows
      .filter((r) => r.normalizedScore !== null)
      .sort((a, b) => (b.normalizedScore ?? 0) - (a.normalizedScore ?? 0));
    rankable.forEach((r, idx) => {
      r.rank = idx + 1;
    });
  }

  return {
    canProduceFinalRanking,
    blockingReasons,
    rows,
  };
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

  project.buildings.forEach((b) => {
    const slots: Array<{ filled: boolean; status: DataQualityStatus; hasSource: boolean }> = [
      {
        filled: ['VERIFIED','MANUAL'].includes(b.location.geocodingStatus) && typeof b.location.latitude==='number' && typeof b.location.longitude==='number' && Number.isFinite(b.location.latitude) && Number.isFinite(b.location.longitude) && Math.abs(b.location.latitude)<=90 && Math.abs(b.location.longitude)<=180,
        status: b.location.geocodingStatus === 'VERIFIED' ? 'SOURCE_DATA' : b.location.geocodingStatus==='MANUAL'?'USER_PROVIDED':'UNKNOWN',
        hasSource: ['VERIFIED','MANUAL'].includes(b.location.geocodingStatus)&&Boolean(b.location.geocodingSource),
      },
      {
        filled: !b.profile.constructionYearUnknown && Number.isInteger(b.profile.constructionYear) && (b.profile.constructionYear??0)>=1500 && (b.profile.constructionYear??0)<=new Date().getFullYear(),
        status: !b.profile.constructionYearUnknown && b.profile.constructionYear !== null ? 'USER_PROVIDED' : 'UNKNOWN',
        hasSource: false,
      },
      {
        filled: typeof b.geometry.footprintAreaM2==='number' && Number.isFinite(b.geometry.footprintAreaM2) && b.geometry.footprintAreaM2>0 && b.geometry.status!=='UNKNOWN',
        status: b.geometry.status,
        hasSource: Boolean(b.geometry.sourceLabel),
      },
      {
        filled: b.profile.knownConstructionType.value !== null,
        status: b.profile.knownConstructionType.status,
        hasSource: Boolean(b.profile.knownConstructionType.sourceLabel),
      },
    ];
    slots.forEach((s) => {
      totalMandatorySlots++;
      statusBreakdown[s.status]++;
      if (s.filled) filledMandatorySlots++;
      else criticalDataGapsCount++;
      if (s.filled && s.hasSource) documentedSourceSlots++;
      if (s.status === 'CONFLICT') conflictCount++;
    });

    [...b.climateRisks,...b.environmentalRisks].forEach((r) => {
      if (r.availabilityStatus !== 'AVAILABLE' || r.hazardClass === 'UNKNOWN') {
        criticalDataGapsCount++;
      }
    });
  });

  project.components.forEach((c) => {
    totalMandatorySlots += 4;
    if (c.manufacturer) {
      filledMandatorySlots++;
      documentedSourceSlots++;
    }
    if (c.installationYear !== null) filledMandatorySlots++;
    if (c.dimensions.lengthM > 0 && c.dimensions.heightM > 0) {
      filledMandatorySlots++;
      statusBreakdown.USER_PROVIDED++;
    }
    if (c.layers.length > 0) filledMandatorySlots++;

    c.layers.forEach((l) => {
      totalMandatorySlots++;
      statusBreakdown[l.densityStatus]++;
      if (l.densityKgM3 !== null && l.densityStatus !== 'UNKNOWN') {
        filledMandatorySlots++;
        if (l.densitySource) documentedSourceSlots++;
      } else {
        criticalDataGapsCount++;
      }
      if (epdFactor(l.epdEvidence)===null) {
        criticalDataGapsCount++;
      }
    });

    Object.values(c.observations).forEach((obs) => {
      statusBreakdown[obs.status]++;
      if (obs.status === 'CONFLICT') conflictCount++;
      if (obs.sourceId || obs.sourceLabel || obs.documentRef) documentedSourceSlots++;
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
    totalMandatorySlots === 0 ? 0 : Math.min(100, Math.round((documentedSourceSlots / totalMandatorySlots) * 100));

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
