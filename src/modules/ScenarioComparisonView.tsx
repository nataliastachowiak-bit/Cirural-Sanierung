import {withFacadeProofGate} from '../lib/facadeProofGate';
import { buildingLabels, emptyBasis, evaluateBuildingDecision } from '../lib/buildingDecision';
import { aggregateBuildingScenario } from '../lib/buildingScenarios';
import type { Project, Building, BuildingComparisonBasis } from '../types/resourceloop';
import React, { useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Copy } from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { calculateScenarioCosts } from '../engine/calculations';
import { TechnicalStatusLabel } from '../components/ui/TrustBadge';

export const ScenarioComparisonView: React.FC = () => {
  const { activeProject, activeComponent, activeBuilding, duplicateScenario, updateBuilding } = useWorkspace();

  const scenarios = useMemo(() => {
    if (!activeProject || !activeComponent) return [];
    return activeProject.scenarios.filter((s) => s.componentId === activeComponent.id).map(s=>withFacadeProofGate(activeComponent,s));
  }, [activeProject, activeComponent]);

  const chartData = useMemo(() => {
    return scenarios.map((s) => {
      const c = calculateScenarioCosts(s);
      return {
        shortName: s.strategyCode === 'CONVENTIONAL_REPLACEMENT' ? 'Ersatz (Ref.)' : s.strategyCode.split('_')[0],
        netCostKnownOrTotal: c.totalNetEur,
        knownPartialEur: c.totalNetEur === null ? c.knownNetSumEur : 0,
        preservedKg: s.environmentalImpact.preservedMaterialKg,
        wasteKg: s.environmentalImpact.expectedWasteKg,
        co2eKg: s.environmentalImpact.ghgEmissionsKgCo2e,
      };
    });
  }, [scenarios]);

  if (!activeProject || !activeComponent) {
    return (
      <div className="bg-white border border-[#101714]/10 rounded-md p-8 text-center text-sm text-[#6E8276]">
        Bitte wählen Sie ein Projekt und Bauteil aus.
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="border-b border-[#101714]/10 pb-5">
        <h1 className="text-2xl font-semibold text-[#101714]">06 · Interaktiver Szenarienvergleich</h1>
        <p className="text-sm text-[#6E8276] mt-1">
          Nebeneinanderstellung aller fünf R-Optionen für „{activeComponent.name}“ und der Vergleichsreferenz. Fehlende Kosten werden nicht durch 0 € ersetzt.
        </p>
      </div>

      {activeBuilding && <BuildingScenarioPanel key={activeProject.id+':'+activeBuilding.id} project={activeProject} buildingId={activeBuilding.id} saved={activeBuilding.scenarioPlans} onSave={plans=>updateBuilding(activeProject.id,activeBuilding.id,{scenarioPlans:plans},'Gebäudevarianten als Entwurf gespeichert')}/>}
      {scenarios.length === 0 ? (
        <div className="bg-white border border-[#101714]/10 rounded-md p-8 text-center text-xs text-[#6E8276]">
          Noch keine Szenarien für dieses Bauteil angelegt. Bitte im Circular Decision Compass initialisieren.
        </div>
      ) : (
        <>
          {/* Charts Row */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <section id="mission-cost-comparison" tabIndex={-1} className="bg-white border border-[#101714]/10 rounded-md p-5 space-y-3">
              <h2 className="text-sm font-semibold text-[#101714]">
                Kostenvergleich (Netto €) — unvollständige Varianten ohne Balkenwert
              </h2>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(16,23,20,0.08)" />
                    <XAxis dataKey="shortName" tick={{ fontSize: 11, fill: '#101714' }} />
                    <YAxis tick={{ fontSize: 11, fill: '#6E8276' }} unit=" €" />
                    <Tooltip
                      formatter={(val) =>
                        val === null || val === undefined ? ['UNKNOWN', 'Netto'] : [`${Number(val).toLocaleString('de-DE')} €`, 'Netto']
                      }
                    />
                    <Bar dataKey="netCostKnownOrTotal" name="Vollständige Kosten (€)" fill="#063D2F" radius={[3, 3, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>

            <section className="bg-white border border-[#101714]/10 rounded-md p-5 space-y-3">
              <h2 className="text-sm font-semibold text-[#101714]">
                Materialerhalt vs. erwarteter Abfall (kg)
              </h2>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(16,23,20,0.08)" />
                    <XAxis dataKey="shortName" tick={{ fontSize: 11, fill: '#101714' }} />
                    <YAxis tick={{ fontSize: 11, fill: '#6E8276' }} unit=" kg" />
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: '11px' }} />
                    <Bar dataKey="preservedKg" name="Erhaltenes Material (kg)" fill="#063D2F" radius={[3, 3, 0, 0]} />
                    <Bar dataKey="wasteKg" name="Erwarteter Abfall (kg)" fill="#C6A45A" radius={[3, 3, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>
          </div>

          {/* 8 Mandatory Questions Matrix */}
          <section className="bg-white border border-[#101714]/10 rounded-md overflow-hidden">
            <div className="p-4 border-b border-[#101714]/10 bg-[#F7F5EF]">
              <h2 className="text-sm font-semibold text-[#101714]">
                Vergleichsmatrix (8 Pflichtfragen je Sanierungsoption)
              </h2>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs align-top">
                <thead className="bg-[#F7F5EF] border-b border-[#101714]/10 text-[#6E8276]">
                  <tr>
                    <th className="py-3 px-3 min-w-[160px]">Prüffrage</th>
                    {scenarios.map((s) => (
                      <th key={s.id} className="py-3 px-3 min-w-[210px] text-[#101714]">
                        <div className="flex items-center justify-between gap-2">
                          <span>{s.strategyCode === 'CONVENTIONAL_REPLACEMENT' ? 'Ersatz-Referenz' : s.strategyCode}</span>
                          <button
                            type="button"
                            onClick={() => duplicateScenario(activeProject.id, s.id)}
                            title="Szenario duplizieren"
                            className="p-1 rounded hover:bg-white text-[#6E8276]"
                          >
                            <Copy className="w-3 h-3" />
                          </button>
                        </div>
                        <div className="font-normal text-[11px] text-[#6E8276] truncate">{s.name}</div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#101714]/10">
                  <tr>
                    <td className="py-3 px-3 font-semibold">1. Was ist vorgesehen?</td>
                    {scenarios.map((s) => (
                      <td key={s.id} className="py-3 px-3 text-[#101714]/85">{s.intendedScope}</td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 px-3 font-semibold">2. Welche Daten liegen vor?</td>
                    {scenarios.map((s) => (
                      <td key={s.id} className="py-3 px-3">
                        <ul className="list-disc pl-4 space-y-0.5">
                          {s.availableDataSummary.map((d, i) => (
                            <li key={i}>{d}</li>
                          ))}
                        </ul>
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 px-3 font-semibold">3. Welche Daten fehlen?</td>
                    {scenarios.map((s) => (
                      <td key={s.id} className="py-3 px-3 text-[#9A5B13]">
                        <ul className="list-disc pl-4 space-y-0.5">
                          {s.missingDataSummary.map((d, i) => (
                            <li key={i}>{d}</li>
                          ))}
                        </ul>
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 px-3 font-semibold">4. Welche Kosten entstehen?</td>
                    {scenarios.map((s) => {
                      const c = calculateScenarioCosts(s);
                      return (
                        <td key={s.id} className="py-3 px-3 font-mono tabular-nums">
                          {c.totalNetEur !== null ? (
                            <div>
                              <div className="font-semibold">{c.totalNetEur.toLocaleString('de-DE')} € netto</div>
                              <div className="text-[11px] text-[#6E8276]">
                                Spanne: {c.sensitivityRangeEur.lowNetEur?.toLocaleString('de-DE')}–
                                {c.sensitivityRangeEur.highNetEur?.toLocaleString('de-DE')} €
                              </div>
                            </div>
                          ) : (
                            <span className="text-[#B91C1C]">
                              UNKNOWN ({c.missingPositionsCount} Position(en) offen)
                            </span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                  <tr>
                    <td className="py-3 px-3 font-semibold">5. Welche Ressourcen bleiben erhalten?</td>
                    {scenarios.map((s) => (
                      <td key={s.id} className="py-3 px-3 font-mono tabular-nums">
                        <div>
                          Erhalt:{' '}
                          {s.environmentalImpact.preservedMaterialKg !== null
                            ? `${s.environmentalImpact.preservedMaterialKg} kg`
                            : 'UNKNOWN'}
                        </div>
                        <div className="text-[11px] text-[#6E8276]">
                          CO₂e:{' '}
                          {s.environmentalImpact.ghgEmissionsKgCo2e !== null
                            ? `${s.environmentalImpact.ghgEmissionsKgCo2e} kg`
                            : 'UNKNOWN'}
                        </div>
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 px-3 font-semibold">6. Welche Risiken bestehen?</td>
                    {scenarios.map((s) => (
                      <td key={s.id} className="py-3 px-3">
                        <ul className="list-disc pl-4 space-y-0.5">
                          {s.risks.map((r, i) => (
                            <li key={i}>{r}</li>
                          ))}
                        </ul>
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 px-3 font-semibold">7. Welche Prüfungen sind erforderlich?</td>
                    {scenarios.map((s) => (
                      <td key={s.id} className="py-3 px-3 text-[#063D2F]">
                        <ul className="list-disc pl-4 space-y-0.5">
                          {s.requiredTests.map((t, i) => (
                            <li key={i}>{t}</li>
                          ))}
                        </ul>
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 px-3 font-semibold">8. Bewertung & Begründung</td>
                    {scenarios.map((s) => (
                      <td key={s.id} className="py-3 px-3 space-y-1.5">
                        <TechnicalStatusLabel status={s.overallTechnicalStatus} />
                        <div className="text-[#101714]/85">{s.technicalSummaryRationale}</div>
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
};

function BuildingScenarioPanel({project,buildingId,saved,onSave}:{project:Project;buildingId:string;saved:Building['scenarioPlans'];onSave:(plans:NonNullable<Building['scenarioPlans']>)=>void}){
 const labels=buildingLabels;
 const [bases,setBases]=useState<Record<string,BuildingComparisonBasis>>(()=>Object.fromEntries(Object.entries(saved??{}).map(([k,v])=>[k,{...emptyBasis,...v.basis}])));
 const patchBasis=(label:string,patch:Partial<BuildingComparisonBasis>)=>{setBases(prev=>({...prev,[label]:{...emptyBasis,...prev[label],...patch}}));setReviewed(prev=>({...prev,[label]:false}));setScope(prev=>({...prev,[label]:false}));};
 const [plans,setPlans]=useState<Record<string,Record<string,string>>>(()=>Object.fromEntries(Object.entries(saved??{}).map(([k,v])=>[k,v.selection])));
 const [reviewed,setReviewed]=useState<Record<string,boolean>>({});
 const [scope,setScope]=useState<Record<string,boolean>>({});
 const components=project.components.filter(c=>c.buildingId===buildingId);
 const decision=evaluateBuildingDecision(project,buildingId,plans,bases,reviewed,scope,project.mcdaWeights);
 return <section className="bg-white border rounded-md p-5 space-y-4"><h2 className="font-semibold">Gebäudevarianten – Kosten des erfassten Umfangs</h2><p className="text-xs">Manuelle Zusammenstellung je Bauteil. Variantenbezeichnungen sind keine automatisch geprüften Sanierungskonzepte. Neubau erfordert zusätzliche, vollständige Leistungsabgrenzung. Zuordnungen können als Entwurf gespeichert werden. Prüfbestätigungen werden nach erneutem Öffnen bewusst zurückgesetzt.</p><button type="button" className="bg-[#063D2F] text-white rounded px-3 py-2 text-xs" onClick={()=>onSave(Object.fromEntries(labels.map(label=>[label,{selection:plans[label]??{},basis:bases[label]??{...emptyBasis},savedAt:new Date().toISOString()}])))}>Gebäudevarianten speichern</button><div className="grid lg:grid-cols-2 gap-3">{labels.map(label=>{
 const plan=plans[label]??{};const basis=bases[label]??emptyBasis;const result=aggregateBuildingScenario(project,buildingId,plan,!!reviewed[label],!!scope[label]);
 return <article key={label} className="border rounded p-3 space-y-2 text-xs"><h3 className="font-semibold text-sm text-[#063D2F]">{label}</h3>{components.map(c=><label key={c.id} className="block">{c.name}<select className="border rounded w-full p-2" value={plan[c.id]??''} onChange={e=>{setPlans({...plans,[label]:{...plan,[c.id]:e.target.value}});setReviewed({...reviewed,[label]:false});setScope({...scope,[label]:false});}}><option value="">Nicht zugeordnet</option>{project.scenarios.filter(s=>s.componentId===c.id).map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label>)}<BuildingBasisFields basis={basis} onChange={patch=>patchBasis(label,patch)}/><label className="block"><input type="checkbox" checked={!!reviewed[label]} onChange={e=>setReviewed({...reviewed,[label]:e.target.checked})}/> Gemeinschaftskosten und Überschneidungen geprüft</label><label className="block"><input type="checkbox" checked={!!scope[label]} onChange={e=>setScope({...scope,[label]:e.target.checked})}/> Erfasster Leistungsumfang vollständig geprüft</label><div>Zuordnung: {result.selectedCount}/{result.componentCount}</div><div>Bekannte Teilsumme: {result.knownPartialEur?.toLocaleString('de-DE')??'UNKNOWN'} EUR</div><strong>Netto im erfassten Umfang: {result.totalNetEur?.toLocaleString('de-DE')??'UNKNOWN'} EUR</strong><ul className="text-[#9A5B13]">{result.issues.map((x,i)=><li key={i}>{x}</li>)}</ul><div>Materialerhalt: {result.preservedKg?.toLocaleString('de-DE')??'UNKNOWN'} kg</div><div>Abfall: {result.wasteKg?.toLocaleString('de-DE')??'UNKNOWN'} kg</div><div>THG: {result.ghgKg?.toLocaleString('de-DE')??'UNKNOWN'} kg CO₂e</div><ul className="text-[#9A5B13]">{result.environmentalIssues.map(x=><li key={x}>{x}</li>)}</ul><p>Keine Bau- oder Abrissfreigabe. Bilanzierung nur für erfassten und geprüften Umfang.</p></article>;
 })}</div><section className="border rounded p-4 space-y-3"><h3 className="font-semibold text-[#063D2F]">Building Decision Compass – vergleichende MCDA</h3><p className="text-xs">Projektgewichte gelten auch hier. Technik und Datenqualität sind Sperrkriterien, keine differenzierenden Scores. Umweltwerte müssen den vollständigen Umfang einschließlich Restleistungen abdecken; die Quelle ist manuell zu prüfen.</p>{!decision.available&&<ul className="text-[#9A5B13] text-xs">{decision.reasons.map(x=><li key={x}>{x}</li>)}</ul>}<div className="overflow-x-auto"><table className="w-full text-xs text-left"><thead><tr>{['Variante','Gesamtkosten netto EUR','THG kg CO₂e','Erhalt kg','Tage','Score / Rang','Offene Kriterien'].map(x=><th key={x} className="p-2">{x}</th>)}</tr></thead><tbody>{decision.rows.map(row=><tr key={row.name} className="border-t"><td className="p-2 font-semibold">{row.name}</td>{[row.net,row.ghg,row.preserved,row.duration].map((x,i)=><td key={i} className="p-2">{x?.toLocaleString('de-DE')??'UNKNOWN'}</td>)}<td className="p-2">{row.rank===null?'Gesperrt':row.score+' / '+row.rank}</td><td className="p-2 text-[#9A5B13]">{row.issues.join('; ')||'Keine offenen Kriterien im Modell'}</td></tr>)}</tbody></table></div></section></section>;
}

function BuildingBasisFields({basis,onChange}:{basis:BuildingComparisonBasis;onChange:(patch:Partial<BuildingComparisonBasis>)=>void}){
 const number=(v:string)=>v.trim()===''?null:Number(v);
 return <fieldset className="border rounded p-2 space-y-2"><legend className="font-semibold">Vergleichsbasis / Restleistungen</legend>
 <label className="block">Restkosten netto (EUR; 0 nur mit Nachweis)<input type="number" min="0" max="1000000000" step="0.01" className="border rounded p-2 w-full" value={basis.residualNetEur??''} onChange={e=>onChange({residualNetEur:number(e.target.value)})}/></label>
 <label className="block">Restkostenquelle / Leistungsumfang<input className="border rounded p-2 w-full" value={basis.residualSource} onChange={e=>onChange({residualSource:e.target.value})}/></label>
 <label className="block">Gebäudeausführungsdauer (Kalendertage)<input type="number" min="0" max="36500" step="any" className="border rounded p-2 w-full" value={basis.durationDays??''} onChange={e=>onChange({durationDays:number(e.target.value)})}/></label>
 <label className="block">Zeitplanquelle<input className="border rounded p-2 w-full" value={basis.durationSource} onChange={e=>onChange({durationSource:e.target.value})}/></label>
 <label className="block">Gemeinsame funktionale Bezugsgröße<input className="border rounded p-2 w-full" value={basis.functionalScope} onChange={e=>onChange({functionalScope:e.target.value})}/></label>
 <label className="block">Gemeinsame Preisbasis / Preisstand<input className="border rounded p-2 w-full" value={basis.priceBasis} onChange={e=>onChange({priceBasis:e.target.value})}/></label>
 <label className="block">Nachweis vollständiger Umweltbilanz inkl. Restleistungen<input className="border rounded p-2 w-full" value={basis.environmentalCoverageSource} onChange={e=>onChange({environmentalCoverageSource:e.target.value})}/></label>
 </fieldset>;
}
