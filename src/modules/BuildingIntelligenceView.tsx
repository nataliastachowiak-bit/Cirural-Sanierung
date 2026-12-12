import { BuildingGeoPhoto } from './GeoPhotoRoom';
import {confirmExternalAi} from '../lib/aiPrivacy';
import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { AlertTriangle, Compass, Download, FileSpreadsheet, Globe, Layers, Loader2, MapPin, Sparkles } from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { TrustStatusLabel } from '../components/ui/TrustBadge';
import { buildRiskRegister, sameRiskLocation } from '../lib/environmentalRegister';
import { createBuildingIntelligencePdf, createBuildingIntelligenceWorkbook } from '../lib/buildingIntelligenceExport';
import { serializeProfessionalWorkbook } from '../lib/professionalWorkbook';

const buildingTypeOptions = ['Unbekannt', 'Einfamilienhaus', 'Mehrfamilienhaus', 'Wohn- und Geschäftsgebäude', 'Büro- und Verwaltungsgebäude', 'Industrie- und Produktionsgebäude', 'Lager- und Logistikgebäude', 'Handels- und Geschäftsgebäude', 'Schule / Bildungseinrichtung', 'Krankenhaus / Pflegeeinrichtung', 'Hotel / Beherbergungsgebäude', 'Sport- und Freizeitgebäude', 'Kultur- und Veranstaltungsgebäude', 'Landwirtschaftliches Gebäude', 'Sonstiges / individuelle Angabe'];
const buildingUsageOptions = ['Unbekannt', 'Wohnen', 'Büronutzung', 'Büronutzung (Gewerbe)', 'Produktion / Werkstatt', 'Lagerung / Logistik', 'Einzelhandel / Dienstleistung', 'Bildung / Betreuung', 'Gesundheit / Pflege', 'Beherbergung / Gastronomie', 'Sport / Freizeit', 'Kultur / Veranstaltung', 'Landwirtschaft', 'Mischnutzung', 'Leerstand', 'Sonstiges / individuelle Angabe'];
const customBuildingOption = 'Sonstiges / individuelle Angabe';
function BuildingCategorySelect({id,label,value,options,onChange}:{id:string;label:string;value:string;options:string[];onChange:(value:string)=>void}){
  const selection=options.includes(value)?value:customBuildingOption;
  const inputStyle="w-full px-3 py-2 text-xs border border-[#101714]/20 rounded-md bg-white";
  return <div className="min-w-0">
    <label htmlFor={id} className="block text-xs text-[#6E8276] mb-1">{label}</label>
    <select id={id} value={value.trim()?selection:'Unbekannt'} onChange={e=>onChange(e.target.value)} className={inputStyle}>
      {options.map(option=><option key={option} value={option}>{option}</option>)}
    </select>
    {selection===customBuildingOption&&value.trim()!==''&&<input aria-label={label+' – individuelle Angabe'} maxLength={200} value={value===customBuildingOption?'':value} onChange={e=>onChange(e.target.value||customBuildingOption)} placeholder="Individuelle Angabe" className={inputStyle+' mt-2'}/>}
  </div>;
}

function parseConstructionYear(value: string, unknown: boolean): number | null {
  const year = Number(value);
  return !unknown && value.trim() !== '' && Number.isInteger(year) && year >= 1000 && year <= new Date().getFullYear() ? year : null;
}

function pollutantHints(year: number | null): string[] {
  if (year === null) return ['UNKNOWN: Bauhistorie und Einbauzeiten vor Eingriff klären.'];
  const hints: string[] = [];
  if (year <= 1993) hints.push('Asbestverdacht: Baubeginn und betroffene Materialien prüfen.');
  else if (year <= 1996) hints.push('Asbest: tatsächlichen Baubeginn zum Stichtag 31.10.1993 klären.');
  if (year < 1996) hints.push('Alte Mineralwolle bei entsprechendem Einbauzeitraum prüfen.');
  else if (year <= 2000) hints.push('Mineralwolle: Einbauzeitraum und Produktnachweis prüfen (TRGS 521).');
  if (year < 1949) hints.push('Bleianstriche, PAK und spätere Umbauten prüfen.');
  else if (year <= 1978) hints.push('PCB, PAK, Holzschutzmittel und alte Beschichtungen materialbezogen prüfen.');
  else if (year <= 1993) hints.push('Dichtungen, Kleber und Beschichtungen materialbezogen prüfen.');
  if (year >= 1994) hints.push('Material- und nutzungsspezifische Gefahrstoffprüfung; kein Ausschluss durch Baujahr.');
  return hints;
}

function deriveAgeClassAndMaterials(year: number | null): {
  ageClass: string;
  materials: string[];
  weaknesses: string[];
  pollutants: string[];
} {
  if (!year) {
    return {
      ageClass: 'Unbekannt (Baujahr nicht dokumentiert)',
      materials: ['Ohne Baujahr keine verlässliche Typisierung — Vor-Ort-Begehung erforderlich'],
      weaknesses: ['Energetischer Standard unbekannt'],
      pollutants: pollutantHints(year),
    };
  }
  if (year < 1949) {
    return {
      ageClass: 'Vor 1949 (Gründerzeit / Altbau)',
      materials: ['Vollziegelmauerwerk', 'Kalkmörtel', 'Holzbalkendecken', 'Einfach-/Kastenfenster'],
      weaknesses: ['Ungedämmte Außenwände', 'Undichte Fensteranschlüsse'],
      pollutants: pollutantHints(year),
    };
  }
  if (year <= 1978) {
    return {
      ageClass: '1949–1978 (Nachkriegs- / frühe Skelettbauten)',
      materials: ['Stahlbeton-Skelett / Mauerwerk', 'Unthermische Metall-/Holzfenster', 'Frühe Mineralwolle'],
      weaknesses: ['Ausgeprägte Wärmebrücken an Deckenstirnen', 'Hohe Transmissionsverluste'],
      pollutants: pollutantHints(year),
    };
  }
  if (year <= 1995) {
    return {
      ageClass: '1979–1995 (2./3. Wärmeschutzverordnung)',
      materials: ['Eloxierte Aluminium-Pfosten-Riegel-Fassaden', '2-fach Isolierverglasung', 'Mineralwolle / Hartschaum'],
      weaknesses: ['Geringe thermische Trennung der Altprofile', 'Gealterte EPDM-Dichtungen'],
      pollutants: pollutantHints(year),
    };
  }
  return {
    ageClass: 'Ab 1996 (WSchV 95 / EnEV / GEG)',
    materials: ['Thermisch getrennte Metall-/Kunststoffsysteme', 'Wärmeschutzverglasung', 'System-Trockenbau'],
    weaknesses: ['Detailanschlüsse und Sonnenschutz im Bestand prüfen'],
    pollutants: pollutantHints(year),
  };
}

export const BuildingIntelligenceView: React.FC = () => {
  const { activeProject, activeBuilding, updateBuilding, language, logAudit, state } = useWorkspace();

  const [street, setStreet] = useState(activeBuilding?.location.street ?? '');
  const [houseNumber, setHouseNumber] = useState(activeBuilding?.location.houseNumber ?? '');
  const [postalCode, setPostalCode] = useState(activeBuilding?.location.postalCode ?? '');
  const [city, setCity] = useState(activeBuilding?.location.city ?? '');
  const [country, setCountry] = useState(activeBuilding?.location.country ?? 'Deutschland');
  const [yearInput, setYearInput] = useState(
    activeBuilding?.profile.constructionYear ? String(activeBuilding.profile.constructionYear) : ''
  );
  const [yearUnknown, setYearUnknown] = useState(activeBuilding?.profile.constructionYearUnknown ?? false);
  const [buildingType, setBuildingType] = useState(activeBuilding?.profile.buildingType ?? 'Unbekannt');
  const [buildingUsage, setBuildingUsage] = useState(activeBuilding?.profile.buildingUsage ?? 'Unbekannt');
  const [footprintArea, setFootprintArea] = useState(
    activeBuilding?.geometry.footprintAreaM2 ? String(activeBuilding.geometry.footprintAreaM2) : ''
  );
  const [floorsCount, setFloorsCount] = useState(
    activeBuilding?.geometry.floorsCount ? String(activeBuilding.geometry.floorsCount) : ''
  );
  const [renovationHistory, setRenovationHistory] = useState(activeBuilding?.profile.renovationHistoryNote ?? '');

  const [gisConsent, setGisConsent] = useState(false);
  useEffect(() => { setGisConsent(false); }, [activeProject?.id, activeBuilding?.id]);

  // Map Layer toggles
  const [showOsmBase, setShowOsmBase] = useState(true);
  const [showSatellite, setShowSatellite] = useState(false);
  const [showNrwAlkisWms, setShowNrwAlkisWms] = useState(false);
  const [showTopo, setShowTopo] = useState(false);

  const [analyzing, setAnalyzing] = useState(false);
  const [briefingLoading, setBriefingLoading] = useState(false);
  const [mapStatus, setMapStatus] = useState<string | null>(null);
  const [geoStatusMsg, setGeoStatusMsg] = useState<string | null>(null);
  const [briefingError, setBriefingError] = useState<string | null>(null);

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);

  useEffect(() => {
    if (!activeBuilding) return;
    setStreet(activeBuilding.location.street);
    setHouseNumber(activeBuilding.location.houseNumber);
    setPostalCode(activeBuilding.location.postalCode);
    setCity(activeBuilding.location.city);
    setCountry(activeBuilding.location.country);
    setYearInput(activeBuilding.profile.constructionYear ? String(activeBuilding.profile.constructionYear) : '');
    setYearUnknown(activeBuilding.profile.constructionYearUnknown);
    setBuildingType(activeBuilding.profile.buildingType);
    setBuildingUsage(activeBuilding.profile.buildingUsage);
    setFootprintArea(activeBuilding.geometry.footprintAreaM2 ? String(activeBuilding.geometry.footprintAreaM2) : '');
    setFloorsCount(activeBuilding.geometry.floorsCount ? String(activeBuilding.geometry.floorsCount) : '');
    setRenovationHistory(activeBuilding.profile.renovationHistoryNote ?? '');
  }, [activeBuilding?.id]);

  useEffect(() => {
    const container = mapContainerRef.current;
    if (!container || !activeBuilding || !gisConsent) return;
    const lat = activeBuilding.location.latitude;
    const lon = activeBuilding.location.longitude;
    const located = lat != null && lon != null && Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180;
    const center: L.LatLngTuple = located ? [lat!, lon!] : [51.1, 10.4];
    const map = L.map(container, { zoomControl: true }).setView(center, located ? 17 : 6);
    mapInstanceRef.current = map;
    setMapStatus(null);
    const osm = () => L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '© OpenStreetMap-Mitwirkende', maxZoom: 19 });
    const base = showSatellite ? L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { attribution: 'Tiles © Esri', maxZoom: 19 }) : showTopo ? L.tileLayer('https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png', { attribution: '© OpenTopoMap (CC-BY-SA)', maxZoom: 17 }) : osm();
    let fallback = false;
    base.on('tileerror', () => {
      if ((showSatellite || showTopo) && !fallback) {
        fallback = true;
        map.removeLayer(base);
        setMapStatus('Gewählter Kartendienst nicht verfügbar. OSM-Ersatzkarte wird geladen.');
        osm().on('tileerror', () => setMapStatus('Kartendienst nicht erreichbar. Standortdaten bleiben erhalten.')).addTo(map);
      } else if (!fallback) setMapStatus('Kartendienst nicht erreichbar. Standortdaten bleiben erhalten.');
    }).addTo(map);
    if (showNrwAlkisWms) {
      L.tileLayer.wms('https://www.wms.nrw.de/geobasis/wms_nw_alkis', {
        layers: 'adv_alkis_gebaeude,adv_alkis_flurstuecke', format: 'image/png',
        transparent: true, attribution: '© GeoBasis NRW (ALKIS Open Data)',
      }).on('tileerror', () => setMapStatus('ALKIS-Ebene nicht erreichbar; Grundkarte bleibt sichtbar.')).addTo(map);
    }
    if (located) {
      const popup = document.createElement('div');
      popup.textContent = activeBuilding.name + ' · ' + [activeBuilding.location.street, activeBuilding.location.houseNumber, activeBuilding.location.postalCode, activeBuilding.location.city].join(' ');
      L.circleMarker(center, { radius: 9, color: '#063D2F', weight: 3, fillColor: '#C6A45A', fillOpacity: 0.9 }).addTo(map).bindPopup(popup);
    }
    const resize = () => map.invalidateSize({ pan: false });
    const observer = new ResizeObserver(resize);
    observer.observe(container);
    const frame = requestAnimationFrame(resize);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      map.remove();
      mapInstanceRef.current = null;
    };
  }, [activeProject?.id, activeBuilding?.id, activeBuilding?.name, activeBuilding?.location.latitude,
    activeBuilding?.location.longitude, activeBuilding?.location.street, activeBuilding?.location.houseNumber,
    activeBuilding?.location.postalCode, activeBuilding?.location.city, showSatellite, showNrwAlkisWms, showTopo, gisConsent]);

  if (!activeProject || !activeBuilding) {
    return (
      <div className="bg-white border border-[#101714]/10 rounded-md p-8 text-center text-sm text-[#6E8276]">
        Bitte wählen oder erstellen Sie zuerst ein Projekt.
      </div>
    );
  }

  const runBuildingAnalysis = async () => {
    setAnalyzing(true);
    setGeoStatusMsg(null);

    const parsedYear = parseConstructionYear(yearInput, yearUnknown);
    const typology = deriveAgeClassAndMaterials(parsedYear);

    let nextLat: number | null = null;
    let nextLon: number | null = null;
    let nextRegion: string | undefined;
    let geocodingStatus = activeBuilding.location.geocodingStatus;
    let geocodingSource = activeBuilding.location.geocodingSource;
    let ambiguityMatches: typeof activeBuilding.location.ambiguityMatches = undefined;
    let osmTags: Record<string, string> = {};
    let nearbyFeatures: string[] = [];
    let osmBuildingFound = false;

    if (!gisConsent) {
      geocodingStatus = 'UNAVAILABLE';
      setGeoStatusMsg('Lokale Gebäudeanalyse ohne externe GIS-Abfrage. Standort bleibt UNKNOWN.');
    } else try {
      const geoRes = await fetch('/api/geo/geocode', {
        signal: AbortSignal.timeout(15000),
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-External-GIS-Consent': 'confirmed' },
        body: JSON.stringify({ street, houseNumber, postalCode, city, country }),
      });
      const geoData = await geoRes.json();

      if (geoRes.ok && geoData.primary) {
        if (geoData.status === 'VERIFIED') {
          nextLat = geoData.primary.lat;
          nextLon = geoData.primary.lon;
          nextRegion = geoData.primary.state ?? undefined;
        }
        geocodingStatus = geoData.status;
        geocodingSource = geoData.source;
        ambiguityMatches = geoData.matches;
        setGeoStatusMsg(
          geoData.status === 'AMBIGUOUS'
            ? `${geoData.matches.length} mögliche Adresstreffer — bitte passenden Treffer unten auswählen oder Adresse korrigieren.`
            : `Adresse über ${geoData.source} geokodiert.`
        );

        // Fetch Overpass building footprint & nearby context
        if (nextLat !== null && nextLon !== null) {
        try {
        const ctxRes = await fetch('/api/geo/building-context', {
          signal: AbortSignal.timeout(12000),
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-External-GIS-Consent': 'confirmed' },
          body: JSON.stringify({ lat: nextLat, lon: nextLon }),
        });
        if (ctxRes.ok) {
          const ctxData = await ctxRes.json();
          osmTags = ctxData.buildingTags ?? {};
          nearbyFeatures = ctxData.nearbyFeatures ?? [];
          osmBuildingFound = Boolean(ctxData.buildingFound);
        }
        } catch { setGeoStatusMsg('Adresse lokalisiert; OSM-Gebäudekontext aktuell nicht verfügbar.'); }
        }
      } else {
        geocodingStatus = 'UNAVAILABLE';
        setGeoStatusMsg(
          geoData.message || 'Geokodierung aktuell nicht verfügbar. Koordinaten und GIS-Ergebnisse bleiben unbekannt.'
        );
      }
    } catch {
      geocodingStatus = 'UNAVAILABLE';
      setGeoStatusMsg('Externe Geo-Schnittstelle nicht erreichbar (Offline/Timeout). Fehlende Daten werden nicht geschätzt.');
    }

    const nextLocation = { street, houseNumber, postalCode, city, country, latitude: nextLat, longitude: nextLon, geocodingStatus, geocodingSource, ambiguityMatches, stateRegion: nextRegion };
    const risks = buildRiskRegister(activeBuilding.id, activeBuilding.climateRisks, activeBuilding.environmentalRisks, sameRiskLocation(activeBuilding.location, nextLocation), nextLocation);
    const positiveNumber = (value: unknown): number | null => {
      const n = Number(value);
      return Number.isFinite(n) && n > 0 ? n : null;
    };
    const parsedFootprint = footprintArea ? positiveNumber(footprintArea) : null;
    const parsedFloors =
      floorsCount
        ? positiveNumber(floorsCount)
        : osmTags['building:levels']
        ? positiveNumber(osmTags['building:levels'])
        : null;

    updateBuilding(
      activeProject.id,
      activeBuilding.id,
      {
        location: {
          street,
          houseNumber,
          postalCode,
          city,
          stateRegion: nextRegion,
          country,
          latitude: nextLat,
          longitude: nextLon,
          geocodingStatus,
          geocodingSource,
          ambiguityMatches,
        },
        geometry: {
          ...activeBuilding.geometry,
          footprintAreaM2: parsedFootprint,
          floorsCount: parsedFloors,
          buildingHeightM: positiveNumber(osmTags.height),
          roofShape: osmTags['roof:shape'] ?? null,
          status: parsedFootprint !== null ? 'USER_PROVIDED' : osmBuildingFound ? 'SOURCE_DATA' : 'UNKNOWN',
        },
        profile: {
          ...activeBuilding.profile,
          constructionYear: parsedYear,
          constructionYearUnknown: parsedYear === null,
          buildingAgeClass: typology.ageClass,
          buildingType,
          buildingUsage,
          typicalAgeMaterials: typology.materials,
          potentialEnergyWeaknesses: typology.weaknesses,
          potentialPollutantHints: typology.pollutants,
          renovationHistoryNote: renovationHistory,
        },
        ...risks,
        gisLayersSnapshot: {
          osmBuildingFound,
          osmTags,
          nearbyFeatures,
          lastCheckedAt: new Date().toISOString(),
        },
      },
      `Gebäudeanalyse für ${street} ${houseNumber}, ${city} durchgeführt.`
    );

    setAnalyzing(false);
  };

  const generateAiBriefing = async () => {
    setBriefingLoading(true);
    setBriefingError(null);
    try {
      if(!confirmExternalAi("Baujahr, Gebäudetyp, Nutzung, Geometrie, Material- und Risikohinweise werden übertragen; keine genaue Adresse."))return;
      const res = await fetch('/api/ai/building-briefing', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-External-AI-Consent':'confirmed' },
        body: JSON.stringify({
          language,
          address: 'Nicht übermittelt',
          constructionYear: yearUnknown || !yearInput ? null : Number(yearInput),
          buildingType,
          buildingUsage,
          geometrySummary: `Grundfläche: ${activeBuilding.geometry.footprintAreaM2 ?? 'UNBEKANNT'} m², Geschosse: ${
            activeBuilding.geometry.floorsCount ?? 'UNBEKANNT'
          }, Dach: ${activeBuilding.geometry.roofShape ?? 'UNBEKANNT'}`,
          knownMaterials: activeBuilding.profile.typicalAgeMaterials,
          climateRisksSummary: activeBuilding.climateRisks
            .map((r) => `${r.label}: ${r.hazardClass} (${r.availabilityStatus})`)
            .join('; '),
          renovationHistoryNote: renovationHistory,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBriefingError(data.error || 'Building Briefing konnte nicht erstellt werden.');
      } else {
        updateBuilding(
          activeProject.id,
          activeBuilding.id,
          {
            profile: {
              ...activeBuilding.profile,
              aiBriefing: data,
            },
          },
          'KI-Building-Briefing erstellt (als AI HYPOTHESIS markiert).'
        );
        logAudit({
          projectId: activeProject.id,
          entityType: 'BUILDING',
          entityId: activeBuilding.id,
          action: 'AI_BRIEFING_GENERATED',
          actor: state.currentUser.name,
          role: state.currentUser.role,
          details: 'Vorbereitendes AI Building Briefing generiert.',
        });
      }
    } catch (err) {
      setBriefingError(err instanceof Error ? err.message : 'Verbindungsfehler');
    } finally {
      setBriefingLoading(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#101714]/10 pb-5">
        <div>
          <h1 className="text-2xl font-semibold text-[#101714]">01 · Building Intelligence</h1>
          <p className="text-sm text-[#6E8276] mt-1">
            Automatisierte Vorbereitung der Gebäude-, Standort- und Klimarisikoanalyse vor der Bauteilerfassung (Deutschland; ALKIS NRW nur in Nordrhein-Westfalen).
          </p>
        </div>

        <button
          type="button"
          onClick={runBuildingAnalysis}
          disabled={analyzing}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md bg-[#063D2F] text-white text-xs font-medium hover:bg-[#101714] disabled:opacity-50 whitespace-nowrap"
        >
          {analyzing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Compass className="w-4 h-4 text-[#C6A45A]" />}
          <span>Gebäudeanalyse starten</span>
        </button>
      </div>

      <section aria-label="Standortbericht exportieren" className="rounded-md border border-[#C6A45A] bg-[#F7F5EF] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div><h2 className="text-sm font-semibold text-[#101714]">Gebäude- und Standortbericht</h2><p className="text-xs text-[#6E8276] mt-1">Gespeicherten Analysestand exportieren – vor dem Download geänderte Eingaben durch Gebäudeanalyse übernehmen. Keine Kartenbilder, kein Gutachten.</p></div>
        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={analyzing} onClick={()=>createBuildingIntelligencePdf(activeProject,activeBuilding.id,new Date().toISOString()).save('ResourceLoop_Standort_'+activeBuilding.id+'.pdf')} className="inline-flex items-center gap-2 rounded-md bg-[#063D2F] text-white px-3 py-2 text-xs disabled:opacity-50"><Download className="w-4 h-4"/>Standortbericht PDF</button>
          <button type="button" disabled={analyzing} onClick={async()=>{const workbook=createBuildingIntelligenceWorkbook(activeProject,activeBuilding.id,new Date().toISOString());const bytes=await serializeProfessionalWorkbook(workbook);const blob=new Blob([new Uint8Array(bytes)],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});const url=URL.createObjectURL(blob);const link=document.createElement('a');link.href=url;link.download='ResourceLoop_Standort_'+activeBuilding.id+'.xlsx';document.body.appendChild(link);link.click();link.remove();window.setTimeout(()=>URL.revokeObjectURL(url),1000);}} className="inline-flex items-center gap-2 rounded-md border border-[#063D2F] text-[#063D2F] px-3 py-2 text-xs disabled:opacity-50"><FileSpreadsheet className="w-4 h-4"/>Standortdaten Excel</button>
        </div>
      </section>

      {geoStatusMsg && (
        <div className="p-3.5 rounded-md bg-white border border-[#101714]/15 text-xs text-[#101714] flex items-center gap-2">
          <MapPin className="w-4 h-4 text-[#063D2F] shrink-0" />
          <span>{geoStatusMsg}</span>
        </div>
      )}

      {/* Address selection is a first-class step, before the map and long form. */}
      {gisConsent && !analyzing && activeBuilding.location.geocodingStatus === 'AMBIGUOUS' &&
        !!activeBuilding.location.ambiguityMatches?.length && (
        <section aria-label="Adresstreffer auswählen" className="rounded-md border border-[#C6A45A] bg-[#F7F5EF] p-4 space-y-3">
          <h2 className="text-sm font-semibold text-[#101714]">{activeBuilding.location.ambiguityMatches.length} Adresstreffer · Standort bestätigen</h2>
          <p className="text-xs text-[#6E8276]">Vergleichen Sie Straße, Hausnummer, PLZ, Ort und Land. Nur den tatsächlich passenden Treffer übernehmen. Die Bestätigung ist manuell und kein amtlicher Nachweis.</p>
          {street.trim() !== activeBuilding.location.street.trim() || houseNumber.trim() !== activeBuilding.location.houseNumber.trim() ||
            postalCode.trim() !== activeBuilding.location.postalCode.trim() || city.trim() !== activeBuilding.location.city.trim() ||
            country.trim() !== activeBuilding.location.country.trim() ? (
            <p role="status" className="text-xs font-medium text-[#9A5B13]">Adresse geändert – bitte Gebäudeanalyse erneut starten, bevor ein Treffer ausgewählt wird.</p>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2">
              {activeBuilding.location.ambiguityMatches.map((m, idx) => (
                <button key={idx} type="button" className="w-full text-left p-3 rounded-md border border-[#101714]/15 bg-white hover:border-[#063D2F] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#063D2F] space-y-1"
                  onClick={() => {
                    if (!gisConsent || analyzing || !Number.isFinite(m.lat) || !Number.isFinite(m.lon) || Math.abs(m.lat)>90 || Math.abs(m.lon)>180) return;
                    updateBuilding(activeProject.id, activeBuilding.id, {
                      location: { ...activeBuilding.location, latitude: m.lat, longitude: m.lon, geocodingStatus: 'MANUAL', ambiguityMatches: [] },
                      gisLayersSnapshot: { osmBuildingFound: false, osmTags: {}, nearbyFeatures: [], lastCheckedAt: new Date().toISOString() },
                      ...buildRiskRegister(activeBuilding.id, [], [], false, activeBuilding.location),
                    }, 'GIS-Treffer manuell bestätigt: ' + m.displayName);
                    setGeoStatusMsg('Standort manuell bestätigt: ' + m.displayName + ' · Karte wird auf den gewählten Treffer zentriert.');
                  }}>
                  <span className="block text-xs font-semibold text-[#101714] break-words">{m.displayName}</span>
                  <span className="block text-[11px] font-mono text-[#6E8276]">{m.lat.toFixed(5)}, {m.lon.toFixed(5)}</span>
                  <span className="block text-xs font-medium text-[#063D2F]">Diesen Standort bestätigen</span>
                </button>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Input Form + Interactive GIS Map */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left: Input Form */}
        <section className="lg:col-span-5 bg-white border border-[#101714]/10 rounded-md p-5 space-y-4">
          <h2 className="text-sm font-semibold text-[#101714]">Gebäude- & Standortdaten</h2>

          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <label className="block text-xs text-[#6E8276] mb-1">Straße</label>
              <input
                type="text"
                value={street}
                onChange={(e) => setStreet(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-[#101714]/20 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs text-[#6E8276] mb-1">Hausnr.</label>
              <input
                type="text"
                value={houseNumber}
                onChange={(e) => setHouseNumber(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-[#101714]/20 rounded-md"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs text-[#6E8276] mb-1">PLZ</label>
              <input
                type="text"
                value={postalCode}
                onChange={(e) => setPostalCode(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-[#101714]/20 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs text-[#6E8276] mb-1">Stadt</label>
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-[#101714]/20 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs text-[#6E8276] mb-1">Land</label>
              <input
                type="text"
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-[#101714]/20 rounded-md"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 items-end">
            <div>
              <label className="block text-xs text-[#6E8276] mb-1">Baujahr</label>
              <input
                type="number"
                disabled={yearUnknown}
                value={yearUnknown ? '' : yearInput}
                onChange={(e) => setYearInput(e.target.value)}
                placeholder={yearUnknown ? 'Unbekannt' : 'z. B. 1984'}
                className="w-full px-3 py-2 text-xs border border-[#101714]/20 rounded-md disabled:bg-[#F7F5EF]"
              />
            </div>
            <label className="flex items-center gap-2 text-xs text-[#101714] pb-2 cursor-pointer">
              <input
                type="checkbox"
                checked={yearUnknown}
                onChange={(e) => setYearUnknown(e.target.checked)}
                className="rounded border-[#101714]/30"
              />
              <span>Baujahr unbekannt</span>
            </label>
          </div>

          <div role="status" aria-live="polite" className="rounded-md border border-[#C6A45A] bg-[#F7F5EF] p-3 text-xs space-y-2">
            <div className="flex items-center gap-2 font-semibold text-[#101714]"><AlertTriangle className="w-4 h-4 text-[#9A5B13]" /> Achtung · Gefahrstoff-Prüfhinweise</div>
            <ul className="list-disc pl-5 text-[#713F12] space-y-1">
              {pollutantHints(parseConstructionYear(yearInput, yearUnknown)).map(hint => <li key={hint}>{hint}</li>)}
            </ul>
            <p>Baujahr ist kein Schadstoffnachweis. Einbauzeit, Umbauten und fachkundige Erkundung vor Eingriff klären. Keine automatische Freigabe.</p>
            <p>Grundlagen: <a className="underline" href="https://www.baua.de/DE/Themen/Chemikalien-Biostoffe/Gefahrstoffe/Informationsportal-Asbest/FAQ/Asbest-FAQ" target="_blank" rel="noreferrer">BAuA Asbest</a> · <a className="underline" href="https://www.baua.de/DE/Angebote/Regelwerk/TRGS/TRGS" target="_blank" rel="noreferrer">TRGS 521</a></p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <BuildingCategorySelect id="building-type" label="Gebäudetyp" value={buildingType} options={buildingTypeOptions} onChange={next=>{if(next!==buildingType){setBuildingType(next);setBuildingUsage('Unbekannt');}}}/>
            <BuildingCategorySelect id="building-usage" label="Nutzung" value={buildingUsage} options={buildingUsageOptions} onChange={setBuildingUsage}/>
            <p className="sm:col-span-2 text-xs text-[#6E8276]">Gebäudetyp und tatsächliche Nutzung separat auswählen. Unbekannte Angaben bleiben offen. Änderungen mit „Gebäudeanalyse starten“ übernehmen.</p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-[#6E8276] mb-1">Grundfläche (m², optional)</label>
              <input
                type="number"
                value={footprintArea}
                onChange={(e) => setFootprintArea(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-[#101714]/20 rounded-md font-mono"
              />
            </div>
            <div>
              <label className="block text-xs text-[#6E8276] mb-1">Geschosse (optional)</label>
              <input
                type="number"
                value={floorsCount}
                onChange={(e) => setFloorsCount(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-[#101714]/20 rounded-md font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs text-[#6E8276] mb-1">Sanierungshistorie (optional)</label>
            <textarea
              rows={2}
              value={renovationHistory}
              onChange={(e) => setRenovationHistory(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-[#101714]/20 rounded-md"
            />
          </div>

        </section>

        {/* Right: Interactive Location Intelligence GIS Map */}
        <section className="lg:col-span-7 bg-white border border-[#101714]/10 rounded-md p-5 flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-[#101714] flex items-center gap-2">
                <Globe className="w-4 h-4 text-[#063D2F]" />
                <span>Location Intelligence (Interaktive GIS-Karte)</span>
              </h2>
              <p className="text-[11px] text-[#6E8276] font-mono tabular-nums">
                Koordinaten:{' '}
                {activeBuilding.location.latitude != null && activeBuilding.location.longitude != null
                  ? `${activeBuilding.location.latitude.toFixed(5)}, ${activeBuilding.location.longitude.toFixed(5)}`
                  : 'UNKNOWN'}{' '}
                · Status: {activeBuilding.location.geocodingStatus}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              <button
                type="button"
                onClick={() => {
                  setShowOsmBase(true);
                  setShowSatellite(false);
                  setShowTopo(false);
                }}
                className={`px-2.5 py-1 rounded border ${
                  showOsmBase && !showSatellite && !showTopo
                    ? 'bg-[#101714] text-white border-[#101714]'
                    : 'bg-[#F7F5EF] border-[#101714]/15'
                }`}
              >
                OSM Grundriss
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowSatellite(true);
                  setShowTopo(false);
                }}
                className={`px-2.5 py-1 rounded border ${
                  showSatellite ? 'bg-[#101714] text-white border-[#101714]' : 'bg-[#F7F5EF] border-[#101714]/15'
                }`}
              >
                Satellit
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowTopo(true);
                  setShowSatellite(false);
                }}
                className={`px-2.5 py-1 rounded border ${
                  showTopo ? 'bg-[#101714] text-white border-[#101714]' : 'bg-[#F7F5EF] border-[#101714]/15'
                }`}
              >
                Topografie
              </button>
              <button
                type="button"
                onClick={() => setShowNrwAlkisWms((v) => !v)}
                className={`px-2.5 py-1 rounded border ${
                  showNrwAlkisWms
                    ? 'bg-[#063D2F] text-white border-[#063D2F]'
                    : 'bg-[#F7F5EF] border-[#101714]/15'
                }`}
              >
                GeoBasis NRW ALKIS (WMS)
              </button>
            </div>
          </div>

          <label className="flex items-start gap-2 text-xs p-3 border rounded bg-[#F7F5EF]"><input type="checkbox" checked={gisConsent} onChange={e => setGisConsent(e.target.checked)} /><span>Ich stimme der externen GIS-Abfrage zu. Adresse und Koordinaten werden an Nominatim und Overpass, Kartenausschnitte und IP-Adresse an die gewählten Kartenanbieter übertragen. Nur öffentliche, nicht vertrauliche Testadressen verwenden. Ohne Zustimmung bleibt die lokale Gebäudeanalyse verfügbar. Zustimmung jederzeit widerrufbar für zukünftige Abfragen.</span></label>
          {!gisConsent && <p className="text-xs text-[#6E8276]">Karte deaktiviert – bitte GIS-Abfrage ausdrücklich freigeben.</p>}
          <div
            ref={mapContainerRef}
            className={gisConsent ? "w-full h-[340px] min-h-[340px] lg:flex-1 rounded border border-[#101714]/15 z-10" : "hidden"}
          />

          {mapStatus && <p role="status" className="text-xs text-[#9A5B13]">{mapStatus}</p>}
          {(activeBuilding.location.latitude == null || activeBuilding.location.longitude == null) && <p className="text-xs text-[#6E8276]">Übersichtskarte · Standort UNKNOWN. Adresse eingeben und Gebäudeanalyse starten.</p>}
          {activeBuilding.gisLayersSnapshot && (
            <div className="text-[11px] text-[#6E8276] flex flex-wrap gap-x-4 gap-y-1">
              <span>
                OSM-Gebäudepolygon: {activeBuilding.gisLayersSnapshot.osmBuildingFound ? 'Gefunden' : 'Nicht detailliert kartiert'}
              </span>
              {activeBuilding.gisLayersSnapshot.nearbyFeatures.length > 0 && (
                <span>Umfeld: {activeBuilding.gisLayersSnapshot.nearbyFeatures.slice(0, 3).join(' · ')}</span>
              )}
            </div>
          )}
        </section>
      </div>

      <BuildingGeoPhoto key={JSON.stringify([activeProject.id,activeBuilding.id,activeBuilding.location.street,activeBuilding.location.houseNumber,activeBuilding.location.postalCode,activeBuilding.location.city,activeBuilding.location.country])} projectId={activeProject.id} buildingId={activeBuilding.id} buildingAddress={[activeBuilding.location.street,activeBuilding.location.houseNumber,activeBuilding.location.postalCode,activeBuilding.location.city].every(v=>v?.trim())?[activeBuilding.location.street,activeBuilding.location.houseNumber+',',activeBuilding.location.postalCode,activeBuilding.location.city].join(' '):''}/>
      {/* Building Profile: Documented Facts vs Typified Assumptions */}
      <section className="bg-white border border-[#101714]/10 rounded-md p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#101714]/10 pb-3">
          <h2 className="text-base font-semibold text-[#101714]">
            Strukturiertes Gebäudeprofil (Dokumentierte Eigenschaften vs. typisierte Annahmen)
          </h2>
          <span className="text-xs text-[#6E8276]">Baualtersklasse: {activeBuilding.profile.buildingAgeClass}</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 text-xs">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-[#101714]">Dokumentierte Konstruktion</span>
              <TrustStatusLabel status={activeBuilding.profile.knownConstructionType.status} />
            </div>
            <p className="text-[#101714]/85 leading-relaxed">
              {activeBuilding.profile.knownConstructionType.value || 'Noch nicht vor Ort dokumentiert.'}
            </p>
            <div className="font-mono text-[11px] text-[#6E8276] pt-1">
              Höhe: {activeBuilding.geometry.buildingHeightM ?? 'UNKNOWN'} m · Dach:{' '}
              {activeBuilding.geometry.roofShape ?? 'UNKNOWN'}
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-[#101714]">Typische Materialien (IWU-Annahme)</span>
              <TrustStatusLabel status="SOURCE_DATA" />
            </div>
            <ul className="list-disc pl-4 space-y-1 text-[#101714]/85">
              {activeBuilding.profile.typicalAgeMaterials.map((m, i) => (
                <li key={i}>{m}</li>
              ))}
            </ul>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-[#101714]">Potenzielle Schadstoffhinweise</span>
              <TrustStatusLabel status="AI_HYPOTHESIS" />
            </div>
            <ul className="list-disc pl-4 space-y-1 text-[#9A5B13]">
              {activeBuilding.profile.potentialPollutantHints.map((p, i) => (
                <li key={i}>{p}</li>
              ))}
            </ul>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-[#101714]">Energetische Schwachstellen & Lücken</span>
              <TrustStatusLabel status="UNKNOWN" />
            </div>
            <ul className="list-disc pl-4 space-y-1 text-[#6E8276]">
              {activeBuilding.profile.potentialEnergyWeaknesses.map((w, i) => (
                <li key={i}>{w}</li>
              ))}
              {activeBuilding.profile.renovationDataGaps.map((g, i) => (
                <li key={`g-${i}`} className="text-[#B91C1C]">Lücke: {g}</li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Climate and Environmental Risk Intelligence */}
      <section className="bg-white border border-[#101714]/10 rounded-md p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#101714]/10 pb-3">
          <div>
            <h2 className="text-base font-semibold text-[#101714]">
              Klima- und Umweltrisiko-Intelligenz
            </h2>
            <p className="text-xs text-[#6E8276]">
              Fehlende Geodaten werden strikt als UNKNOWN geführt und niemals als geringes Risiko interpretiert. Quellenlinks öffnen amtliche Daten- und Auskunftsstellen; ein Link bedeutet noch keinen abgerufenen Standortbefund. Kein Ersatz für ein Gebäudeschadensgutachten.
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F7F5EF] border-b border-[#101714]/10 text-[#6E8276]">
              <tr>
                <th className="py-2.5 px-3 font-medium">Risikokategorie</th>
                <th className="py-2.5 px-3 font-medium">Quelle & Stand</th>
                <th className="py-2.5 px-3 font-medium">Verfügbarkeit</th>
                <th className="py-2.5 px-3 font-medium">Gefahrenklasse</th>
                <th className="py-2.5 px-3 font-medium">Sanierungsrelevanz & Empfohlene Prüfung</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#101714]/10">
              {[...activeBuilding.climateRisks, ...activeBuilding.environmentalRisks].map((risk) => (
                <tr key={risk.id}>
                  <td className="py-3 px-3 font-medium text-[#101714]">{risk.label}</td>
                  <td className="py-3 px-3 text-[#6E8276]">
                    <div>{risk.sourceUrl ? <a href={risk.sourceUrl} target="_blank" rel="noreferrer" className="underline decoration-[#C6A45A] underline-offset-2 hover:text-[#063D2F]">{risk.sourceName} ↗</a> : risk.sourceName}</div>
                    <div className="font-mono text-[11px]">
                      Stand: {risk.dataDate} · {risk.spatialResolution}
                    </div>
                  </td>
                  <td className="py-3 px-3 font-mono text-[11px]">{risk.availabilityStatus}</td>
                  <td className="py-3 px-3 font-mono">
                    {risk.hazardClass === 'UNKNOWN' ? (
                      <TrustStatusLabel status="UNKNOWN" />
                    ) : (
                      <span className="text-[#101714] font-medium">{risk.hazardClass}</span>
                    )}
                  </td>
                  <td className="py-3 px-3">
                    <div className="text-[#101714]">{risk.renovationRelevance}</div>
                    <div className="text-[#063D2F] mt-0.5">Prüfung: {risk.recommendedExpertCheck}</div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* AI Building Briefing */}
      <section className="bg-white border border-[#101714]/10 rounded-md p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#101714]/10 pb-3">
          <div>
            <h2 className="text-base font-semibold text-[#101714] flex items-center gap-2">
              <Layers className="w-4 h-4 text-[#063D2F]" />
              <span>AI Building Briefing</span>
            </h2>
            <p className="text-xs text-[#6E8276]">
              Vorbereitende KI-Analyse mit priorisiertem Untersuchungsplan (kein technisches Gutachten).
            </p>
          </div>
          <button
            type="button"
            onClick={generateAiBriefing}
            disabled={briefingLoading}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-[#101714] text-white text-xs font-medium hover:bg-[#063D2F] disabled:opacity-50"
          >
            {briefingLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5 text-[#C6A45A]" />}
            <span>Briefing mit Gemini generieren</span>
          </button>
        </div>

        {briefingError && (
          <div className="p-3 rounded border border-[#B91C1C]/30 bg-[#FEF2F2] text-xs text-[#B91C1C] flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{briefingError}</span>
          </div>
        )}

        {activeBuilding.profile.aiBriefing ? (
          <div className="space-y-4 text-xs">
            <div className="p-3 rounded bg-[#F7F5EF] border border-[#101714]/10 flex items-center justify-between gap-3">
              <span>{activeBuilding.profile.aiBriefing.disclaimer}</span>
              <TrustStatusLabel status="AI_HYPOTHESIS" />
            </div>

            <p className="text-sm text-[#101714] leading-relaxed">
              {activeBuilding.profile.aiBriefing.summary}
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div>
                <h3 className="font-semibold text-[#063D2F] mb-1.5">Sanierungsschwerpunkte & Ressourcenpotenziale</h3>
                <ul className="list-disc pl-4 space-y-1 text-[#101714]/85">
                  {activeBuilding.profile.aiBriefing.renovationPriorities.map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                  {activeBuilding.profile.aiBriefing.resourcePotentials.map((item, i) => (
                    <li key={`rp-${i}`}>{item}</li>
                  ))}
                </ul>
              </div>
              <div>
                <h3 className="font-semibold text-[#B91C1C] mb-1.5">Datenlücken & offene technische Fragen</h3>
                <ul className="list-disc pl-4 space-y-1 text-[#101714]/85">
                  {activeBuilding.profile.aiBriefing.dataGaps.map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                  {activeBuilding.profile.aiBriefing.openTechnicalQuestions.map((item, i) => (
                    <li key={`oq-${i}`}>{item}</li>
                  ))}
                </ul>
              </div>
            </div>

            <div>
              <h3 className="font-semibold text-[#101714] mb-2">Priorisierter Untersuchungsplan</h3>
              <div className="divide-y divide-[#101714]/10 border border-[#101714]/10 rounded">
                {activeBuilding.profile.aiBriefing.prioritizedInspectionPlan.map((step) => (
                  <div key={step.step} className="p-3 flex items-start justify-between gap-4">
                    <div>
                      <div className="font-medium text-[#101714]">
                        {step.step}. {step.task}
                      </div>
                      <div className="text-[#6E8276] mt-0.5">{step.rationale}</div>
                    </div>
                    <span className="font-mono text-[11px] px-2 py-0.5 border border-[#101714]/15 rounded shrink-0">
                      {step.priority}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="text-xs text-[#6E8276]">
            Noch kein KI-Building-Briefing für dieses Gebäude erstellt. Klicken Sie auf „Briefing mit Gemini generieren“.
          </div>
        )}
      </section>
    </div>
  );
};
