import { createMaterialEvidence } from '../lib/materialEvidence';
import type { MaterialEvidence } from '../types/resourceloop';
import { screenPollutants } from '../lib/pollutantRegister';
import React, { useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Search } from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { TrustStatusLabel } from '../components/ui/TrustBadge';
import { calculateComponentQuantities } from '../engine/calculations';

export const MaterialIntelligenceView: React.FC = () => {
  const { state, activeProject, activeComponent, updateComponent } = useWorkspace();
  const [query, setQuery] = useState('');
  const [selectedScenarioId, setSelectedScenarioId] = useState<string>('');

  const filteredMaterials = useMemo(() => {
    const q = query.toLowerCase().trim();
    if (!q) return state.materials;
    return state.materials.filter(
      (m) =>
        m.name.toLowerCase().includes(q) ||
        m.group.toLowerCase().includes(q) ||
        m.reusePotential.toLowerCase().includes(q)
    );
  }, [state.materials, query]);

  const componentScenarios = useMemo(() => {
    if (!activeProject || !activeComponent) return [];
    return activeProject.scenarios.filter((s) => s.componentId === activeComponent.id);
  }, [activeProject, activeComponent]);

  const activeScenario =
    componentScenarios.find((s) => s.id === selectedScenarioId) ?? componentScenarios[0];

  const qty = activeComponent ? calculateComponentQuantities(activeComponent) : null;

  const flowChartData = useMemo(() => {
    const mass = (value: number | null | undefined) => typeof value === 'number' && Number.isFinite(value) && value >= 0 ? Math.round(value * 100) / 100 : null;
    const stock = { stage: qty?.massCompleteness === 'PARTIAL' ? 'Bekannte Teilmasse' : 'Bestand', masseKg: qty?.valid ? mass(qty.totalMassKg) : null };
    if (!activeScenario) return [stock];
    const env = activeScenario.environmentalImpact;
    return [
      stock,
      { stage: 'Erhaltenes Material', masseKg: mass(env.preservedMaterialKg) },
      { stage: 'Wiederverwendungspotenzial', masseKg: mass(env.reusePotentialKg) },
      { stage: 'Recyclingmasse', masseKg: mass(env.recyclingMassKg) },
      { stage: 'Erwarteter Abfall', masseKg: mass(env.expectedWasteKg) },
    ];
  }, [qty, activeScenario]);

  return (
    <div className="space-y-8">
      <div className="border-b border-[#101714]/10 pb-5">
        <h1 className="text-2xl font-semibold text-[#101714]">04 · Material Intelligence & Material Flow</h1>
        <p className="text-sm text-[#6E8276] mt-1">
          Strukturierte Materialbibliothek ohne erfundene EPDs sowie Gegenüberstellung von realem Bestand und Szenario-Materialfluss.
        </p>
      </div>

      {/* Material Flow Visualization */}
      <section className="bg-white border border-[#101714]/10 rounded-md p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#101714]/10 pb-3">
          <div>
            <h2 className="text-base font-semibold text-[#101714]">
              Materialfluss-Analyse: Dokumentierter Bestand vs. Szenarioprognose
            </h2>
            <p className="text-xs text-[#6E8276]">
              Bauteil: {activeComponent?.name ?? 'Kein Bauteil gewählt'} · Bekannte Teilmassen sind keine vollständige Bestandsmasse. Szenarioindikatoren können sich überschneiden und dürfen nicht addiert werden.
            </p>
          </div>
          {componentScenarios.length > 0 && (
            <select
              value={activeScenario?.id ?? ''}
              onChange={(e) => setSelectedScenarioId(e.target.value)}
              className="px-3 py-2 text-xs border border-[#101714]/20 rounded-md bg-white"
            >
              {componentScenarios.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 gap-2 text-xs">{flowChartData.map(row => <div key={row.stage} className="p-3 rounded border border-[#101714]/10"><div>{row.stage}</div><strong>{row.masseKg === null ? "UNKNOWN" : row.masseKg.toLocaleString("de-DE")+" kg"}</strong></div>)}</div>
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={flowChartData} layout="vertical" margin={{ top: 8, right: 24, left: 40, bottom: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(16,23,20,0.08)" />
              <XAxis type="number" unit=" kg" tick={{ fontSize: 11, fill: '#6E8276' }} />
              <YAxis type="category" dataKey="stage" width={160} tick={{ fontSize: 11, fill: '#101714' }} />
              <Tooltip
                formatter={(val) => [`${val} kg`, 'Masse']}
                contentStyle={{ fontSize: '12px', borderColor: 'rgba(16,23,20,0.15)' }}
              />
              <Bar dataKey="masseKg" fill="#063D2F" radius={[0, 3, 3, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {activeComponent && <section className="bg-white border border-[#101714]/10 rounded-md p-6 space-y-3">
        <h2 className="text-base font-semibold">Schadstoff-Prüfregister</h2>
        <p className="text-xs">Einbaujahr: {activeComponent.installationYear ?? 'UNKNOWN'} · Hinweise sind keine Befunde. Fehlende Hinweise bedeuten keine Schadstofffreiheit. Abfallschlüssel und Laborergebnisse sind separat nachzuweisen.</p>
        <div className="grid md:grid-cols-2 gap-3">{screenPollutants(activeComponent).map(p=><article key={p.id} className="border rounded p-3 text-xs space-y-1">
          <strong>{p.name}</strong><div>{p.context}</div><div>{p.matched?'Materialhinweis vorhanden – prüfen':'Kein Texthinweis – nicht ausgeschlossen'}</div><TrustStatusLabel status="UNKNOWN"/><div>{p.historicalHint}</div><div>{p.check}</div>{p.sourceUrl && <a className="underline text-[#063D2F]" href={p.sourceUrl} target="_blank" rel="noopener noreferrer">Fachquelle öffnen</a>}
        </article>)}</div>
      </section>}
      {activeProject && activeComponent && <MaterialEvidencePanel key={activeComponent.id} records={activeComponent.materialEvidence ?? []} onAdd={record=>updateComponent(activeProject.id,activeComponent.id,{materialEvidence:[...(activeComponent.materialEvidence ?? []),record]},'Materialnachweis manuell erfasst: '+record.parameter)} />}
      {/* Material Library */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-[#101714]">
            Materialbibliothek ({filteredMaterials.length} Werkstoffgruppen)
          </h2>
          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 text-[#6E8276] absolute left-3 top-2.5" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Material suchen (z. B. Aluminium, Glas, KMF)…"
              className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-[#101714]/20 rounded-md"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredMaterials.map((mat) => (
            <article key={mat.id} className="bg-white border border-[#101714]/10 rounded-md p-5 space-y-3 text-xs">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-mono text-[11px] text-[#6E8276]">{mat.group}</div>
                  <h3 className="text-sm font-semibold text-[#101714]">{mat.name}</h3>
                </div>
                <TrustStatusLabel status={mat.environmentalDataStatus} />
              </div>

              <div className="grid grid-cols-2 gap-3 py-2 border-y border-[#101714]/10">
                <div>
                  <div className="text-[#6E8276]">Rohdichte</div>
                  <div className="font-mono font-semibold tabular-nums">
                    {mat.densityKgM3 !== null ? `${mat.densityKgM3} kg/m³` : 'UNKNOWN'}
                  </div>
                </div>
                <div>
                  <div className="text-[#6E8276]">GWP (EN 15804 Referenz)</div>
                  <div className="font-mono font-semibold tabular-nums">
                    {mat.gwpKgCo2ePerKg !== null ? `${mat.gwpKgCo2ePerKg} kg CO₂e/kg` : 'UNKNOWN'}
                  </div>
                </div>
              </div>

              <div className="space-y-1.5 text-[#101714]/85">
                <div>
                  <span className="font-semibold">Wiederverwendung:</span> {mat.reusePotential}
                </div>
                <div>
                  <span className="font-semibold">Recycling:</span> {mat.recyclingPotential}
                </div>
                <div>
                  <span className="font-semibold">Demontage:</span> {mat.disassemblyRequirements}
                </div>
                {mat.pollutantHints.length > 0 && (
                  <div className="text-[#9A5B13]">
                    <span className="font-semibold">Schadstoffhinweis:</span> {mat.pollutantHints.join(' ')}
                  </div>
                )}
              </div>

              <div className="text-[11px] font-mono text-[#6E8276] pt-1">
                Quelle: {mat.epdReference ?? mat.sourceName}
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
};

function MaterialEvidencePanel({records,onAdd}:{records:MaterialEvidence[];onAdd:(record:MaterialEvidence)=>void}){
 const blank={kind:'LAB' as MaterialEvidence['kind'],parameter:'',result:'',unit:'',sourceRef:'',sampleRef:''};
 const [draft,setDraft]=useState(blank);
 const [error,setError]=useState('');
 const fields=[['parameter','Parameter'],['result','Dokumentiertes Ergebnis / Abfallschlüssel'],['unit','Einheit (falls zutreffend)'],['sampleRef','Probenreferenz / Materialschicht'],['sourceRef','Berichtsnummer / Nachweisquelle']] as const;
 return <section className="bg-white border border-[#101714]/10 rounded-md p-6 space-y-4 text-xs">
  <h2 className="text-base font-semibold text-[#063D2F]">Material Evidence Register</h2>
  <p>EPD: GWP-Modul(e) im Parameter angeben (z. B. A1–A3), deklarierte Einheit, Wert, Datensatzversion und Quelle dokumentieren. Keine automatische Übernahme in die Berechnung. Manuell übertragene Angaben bleiben USER_PROVIDED. Keine automatische fachliche Bestätigung, Abfallfreigabe oder Änderung der Schadstoffbewertung.</p>
  <form className="grid md:grid-cols-2 gap-3" onSubmit={e=>{e.preventDefault();const record=createMaterialEvidence(draft,crypto.randomUUID(),new Date().toISOString());if(!record){setError('Pflichtfelder und Abfallschlüssel prüfen (Format: 00 00 00, ggf. *).');return;}onAdd(record);setDraft(blank);setError('');}}>
   <label className="flex flex-col gap-1">Nachweisart<select className="border rounded p-2" value={draft.kind} onChange={e=>setDraft({...draft,kind:e.target.value as MaterialEvidence['kind']})}><option value="LAB">Laborbefund</option><option value="CHEMICAL">Chemische Eigenschaft</option><option value="PHYSICAL">Physikalische Eigenschaft</option><option value="WASTE">Abfallklassifikation</option><option value="EPD">EPD / ÖKOBAUDAT-Nachweis</option></select></label>
   {fields.map(([key,label])=><label key={key} className="flex flex-col gap-1">{label}<input className="border rounded p-2" required={key!=='unit'} maxLength={2000} value={draft[key]} onChange={e=>setDraft({...draft,[key]:e.target.value})}/></label>)}
   {error&&<p role="alert" className="text-red-700 md:col-span-2">{error}</p>}
   <button type="submit" className="bg-[#063D2F] text-white rounded px-4 py-2 md:col-span-2">Nachweis erfassen</button>
  </form>
  <div className="space-y-2">{records.length===0?<p>Keine Materialnachweise erfasst.</p>:records.map(record=><article key={record.id} className="border rounded p-3 break-words"><div className="flex justify-between gap-2"><strong>{record.parameter} · {record.kind}</strong><TrustStatusLabel status="USER_PROVIDED"/></div><div>{record.result} {record.unit}</div><div>Probe: {record.sampleRef} · Quelle: {record.sourceRef}</div><div>Erfasst: {record.recordedAt}</div></article>)}</div>
 </section>;
}
