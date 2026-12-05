import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { AlertTriangle, Compass, Globe, Layers, Loader2, MapPin, Sparkles } from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { TrustStatusLabel } from '../components/ui/TrustBadge';
import type { RiskItem } from '../types/resourceloop';
import { SiteRiskPanel } from './SiteRiskPanel';
import { addressKey, validCoordinates, parseCoordinate, positiveNumber, validYear, isNrw, type GeoMatch } from '../engine/gis';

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
      pollutants: ['Schadstoffverdacht grundsätzlich ungeklärt (vor Eingriff prüfen)'],
    };
  }
  if (year < 1949) {
    return {
      ageClass: 'Vor 1949 (Gründerzeit / Altbau)',
      materials: ['Vollziegelmauerwerk', 'Kalkmörtel', 'Holzbalkendecken', 'Einfach-/Kastenfenster'],
      weaknesses: ['Ungedämmte Außenwände', 'Undichte Fensteranschlüsse'],
      pollutants: ['Alte Holzanstriche (Blei), teerhaltige Abdichtungen möglich'],
    };
  }
  if (year <= 1978) {
    return {
      ageClass: '1949–1978 (Nachkriegs- / frühe Skelettbauten)',
      materials: ['Stahlbeton-Skelett / Mauerwerk', 'Unthermische Metall-/Holzfenster', 'Frühe Mineralwolle'],
      weaknesses: ['Ausgeprägte Wärmebrücken an Deckenstirnen', 'Hohe Transmissionsverluste'],
      pollutants: ['Hohes Risiko: Asbest (Faserzement/Kleber), PCB in Fugenmassen, alte KMF (< 2000), PCP im Holz'],
    };
  }
  if (year <= 1995) {
    return {
      ageClass: '1979–1995 (2./3. Wärmeschutzverordnung)',
      materials: ['Eloxierte Aluminium-Pfosten-Riegel-Fassaden', '2-fach Isolierverglasung', 'Mineralwolle / Hartschaum'],
      weaknesses: ['Geringe thermische Trennung der Altprofile', 'Gealterte EPDM-Dichtungen'],
      pollutants: ['Alte Mineralwolle (KMF vor 2000 nach TRGS 521), vereinzelt PCB/Asbest in Dichtmassen'],
    };
  }
  return {
    ageClass: 'Ab 1996 (WSchV 95 / EnEV / GEG)',
    materials: ['Thermisch getrennte Metall-/Kunststoffsysteme', 'Wärmeschutzverglasung', 'System-Trockenbau'],
    weaknesses: ['Detailanschlüsse und Sonnenschutz im Bestand prüfen'],
    pollutants: ['HBCD in XPS/EPS bis 2015 möglich; KMF ab 2000 i. d. R. RAL-geprüft (Nachweis prüfen)'],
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
  const [buildingType, setBuildingType] = useState(activeBuilding?.profile.buildingType ?? 'Büro- und Verwaltungsgebäude');
  const [buildingUsage, setBuildingUsage] = useState(activeBuilding?.profile.buildingUsage ?? 'Büronutzung');
  const [footprintArea, setFootprintArea] = useState(
    activeBuilding?.geometry.footprintAreaM2 ? String(activeBuilding.geometry.footprintAreaM2) : ''
  );
  const [floorsCount, setFloorsCount] = useState(
    activeBuilding?.geometry.floorsCount ? String(activeBuilding.geometry.floorsCount) : ''
  );
  const [renovationHistory, setRenovationHistory] = useState(activeBuilding?.profile.renovationHistoryNote ?? '');

  // Map Layer toggles
  const [showOsmBase, setShowOsmBase] = useState(true);
  const [showSatellite, setShowSatellite] = useState(false);
  const [showNrwAlkisWms, setShowNrwAlkisWms] = useState(false);
  const [showTopo, setShowTopo] = useState(false);

  const [analyzing, setAnalyzing] = useState(false);
  const [briefingLoading, setBriefingLoading] = useState(false);
  const [geoStatusMsg, setGeoStatusMsg] = useState<string | null>(null);
  const [briefingError, setBriefingError] = useState<string | null>(null);
  const [pending,setPending]=useState<{key:string;matches:GeoMatch[];source:string;date:string}|null>(null);
  const [manualLat,setManualLat]=useState('');const [manualLon,setManualLon]=useState('');const [manualRegion,setManualRegion]=useState('');
  const [tileError,setTileError]=useState(false);
  const address={street,houseNumber,postalCode,city,country};
  const currentKey=addressKey(address);
  const addressDirty=!!activeBuilding&&currentKey!==addressKey(activeBuilding.location);
  const confirmedLocation=!!activeBuilding&&['VERIFIED','MANUAL'].includes(activeBuilding.location.geocodingStatus)&&validCoordinates(activeBuilding.location.latitude,activeBuilding.location.longitude);
  const nrw=confirmedLocation&&isNrw(activeBuilding?.location.stateRegion);
  const operationRef=useRef(0);

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);

  useEffect(() => {
    operationRef.current++;setPending(null);setGeoStatusMsg(null);setBriefingError(null);setAnalyzing(false);setBriefingLoading(false);setShowNrwAlkisWms(false);setManualLat('');setManualLon('');setManualRegion('');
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

  // Initialize & update Leaflet GIS Map
  useEffect(() => {
    if (!mapContainerRef.current) return;
    const lat = confirmedLocation ? activeBuilding!.location.latitude! : 51.1;
    const lon = confirmedLocation ? activeBuilding!.location.longitude! : 10.4;
    const zoom=confirmedLocation?17:6;
    setTileError(false);

    if (!mapInstanceRef.current) {
      const map = L.map(mapContainerRef.current, { zoomControl: true }).setView([lat, lon], zoom);
      mapInstanceRef.current = map;
    } else {
      mapInstanceRef.current.setView([lat, lon], zoom);
    }

    const map = mapInstanceRef.current;
    map.eachLayer((layer) => map.removeLayer(layer));

    if (showOsmBase && !showSatellite && !showTopo) {
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
        maxZoom: 19,
      }).addTo(map);
    }
    if (showTopo) {
      L.tileLayer('https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png', {
        attribution: '© OpenTopoMap (CC-BY-SA)',
        maxZoom: 17,
      }).addTo(map);
    }
    if (showSatellite) {
      L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
        attribution: 'Tiles © Esri',
        maxZoom: 19,
      }).addTo(map);
    }
    if (showNrwAlkisWms && nrw) {
      L.tileLayer
        .wms('https://www.wms.nrw.de/geobasis/wms_nw_alkis', {
          layers: 'adv_alkis_gebaeude,adv_alkis_flurstuecke',
          format: 'image/png',
          transparent: true,
          attribution: '© GeoBasis NRW (ALKIS Open Data)',
        })
        .addTo(map);
    }

    map.eachLayer(layer=>{if(layer instanceof L.TileLayer)layer.on('tileerror',()=>setTileError(true));});
    if (confirmedLocation && activeBuilding) {
      L.circleMarker([lat, lon], {
        radius: 9,
        color: '#063D2F',
        weight: 3,
        fillColor: '#C6A45A',
        fillOpacity: 0.9,
      })
        .addTo(map)
        .bindPopup((()=>{const el=document.createElement('div');el.textContent=activeBuilding.name+' · '+activeBuilding.location.street+' '+activeBuilding.location.houseNumber+', '+activeBuilding.location.postalCode+' '+activeBuilding.location.city;return el;})());
    }
  }, [
    activeBuilding?.id,
    activeBuilding?.location.latitude,
    activeBuilding?.location.longitude,
    activeBuilding?.location.geocodingStatus,
    activeBuilding?.location.stateRegion,
    activeBuilding?.name,
    confirmedLocation,nrw,
    showOsmBase,
    showSatellite,
    showNrwAlkisWms,
    showTopo,
  ]);

  useEffect(() => {
    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, []);

  if (!activeProject || !activeBuilding) {
    return (
      <div className="bg-white border border-[#101714]/10 rounded-md p-8 text-center text-sm text-[#6E8276]">
        Bitte wählen oder erstellen Sie zuerst ein Projekt.
      </div>
    );
  }

  const validateInputs=()=>{
    if(!street.trim()||!city.trim()||!country.trim()){setGeoStatusMsg('Straße, Stadt und Land eingeben.');return false;}
    if(!yearUnknown&&yearInput.trim()&&validYear(yearInput)===null){setGeoStatusMsg('Ungültiges Baujahr.');return false;}
    if(footprintArea.trim()&&positiveNumber(footprintArea)===null||floorsCount.trim()&&positiveNumber(floorsCount,true)===null){setGeoStatusMsg('Grundfläche positiv, Geschosse als positive ganze Zahl eingeben.');return false;}
    return true;
  };
  const runBuildingAnalysis=async()=>{
    if(!validateInputs())return;
    if(!window.confirm('Adresse an konfigurierten Geocoding-Dienst übertragen? Keine vertraulichen oder personenbezogenen Angaben.'))return;
    const op=++operationRef.current;setAnalyzing(true);setPending(null);setGeoStatusMsg(null);
    try{
      const response=await fetch('/api/geo/geocode',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(address)});
      const data=await response.json();if(op!==operationRef.current)return;
      const matches=(Array.isArray(data.matches)?data.matches:[]).filter((m:GeoMatch)=>validCoordinates(m.lat,m.lon));
      if(response.ok&&matches.length){setPending({key:currentKey,matches,source:data.source,date:data.retrievedAt});setGeoStatusMsg('Treffer prüfen und ausdrücklich bestätigen. Ungefähre Treffer nicht als Gebäudeadresse verwenden.');}
      else setGeoStatusMsg((data.message||'Keine Geokodierung verfügbar.')+' Gespeicherter Standort unverändert; alternativ manuelle Koordinaten.');
    }catch{if(op===operationRef.current)setGeoStatusMsg('Geocoder nicht erreichbar. Gespeicherter Standort unverändert.');}
    finally{if(op===operationRef.current)setAnalyzing(false);}
  };
  const saveLocation=async(match:GeoMatch|null,source:string,date:string,manual:boolean)=>{
    if(!validateInputs())return;
    if(match&&!validCoordinates(match.lat,match.lon))return;
    const old=activeBuilding.location;
    const changed=currentKey!==addressKey(old)||old.latitude!==(match?.lat??null)||old.longitude!==(match?.lon??null);
    if(changed&&confirmedLocation&&!window.confirm('Standort dieses Gebäudes ändern? Alte GIS-, Risiko- und Geometriedaten werden verworfen. Für ein anderes Gebäude ein neues Projekt verwenden.'))return;
    const op=++operationRef.current;setAnalyzing(true);setGeoStatusMsg(null);
    let tags:Record<string,string>={},nearby:string[]=[],found=false,candidates=0,osmStatus:'AVAILABLE'|'PARTIAL'|'UNAVAILABLE'='UNAVAILABLE',retrievedAt='';
    try{
      if(match&&window.confirm('Koordinaten und Adresse an Overpass übermitteln? Ohne Übermittlung bleiben GIS-Tags UNKNOWN.')){
        const res=await fetch('/api/geo/building-context',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({lat:match.lat,lon:match.lon,street,houseNumber,postalCode})});
        const data=await res.json();
        if(res.ok){osmStatus=data.osmStatus==='AVAILABLE'?'AVAILABLE':'PARTIAL';found=!!data.buildingFound&&osmStatus==='AVAILABLE';tags=found?data.buildingTags??{}:{};nearby=Array.isArray(data.nearbyFeatures)?data.nearbyFeatures:[];candidates=Number(data.candidateCount)||0;retrievedAt=data.retrievedAt??'';}
      }
    }catch{/* Unknown, no stale tags */}
    if(op!==operationRef.current)return;
    const year=yearUnknown?null:validYear(yearInput),typology=deriveAgeClassAndMaterials(year);
    const region=match?.state??undefined;
    const baseRisks:RiskItem[]=isNrw(region)?[
      {id:'risk-flood-'+activeBuilding.id,category:'RIVER_FLOOD',label:'Flusshochwasser (HQ100 / HQextrem)',sourceName:'Hochwassergefahrenkarten NRW (ELWAS)',dataDate:'Nicht abgerufen',spatialResolution:'UNKNOWN',availabilityStatus:'MANUAL_IMPORT_REQUIRED',hazardClass:'UNKNOWN',renovationRelevance:'Vor Keller-/Erdgeschosssanierung klären.',recommendedExpertCheck:'Amtliche Gefahrenkarte abgleichen.'},
      {id:'risk-rain-'+activeBuilding.id,category:'HEAVY_RAIN',label:'Starkregen',sourceName:'BKG / kommunale Starkregengefahrenkarte',dataDate:'Nicht abgerufen',spatialResolution:'UNKNOWN',availabilityStatus:'MANUAL_IMPORT_REQUIRED',hazardClass:'UNKNOWN',renovationRelevance:'Entwässerung und Rückstauschutz prüfen.',recommendedExpertCheck:'Gefahrenkarte abgleichen.'}
    ]:[{id:'risk-site-'+activeBuilding.id,category:'SURFACE_FLOODING',label:'Standortgefahren',sourceName:'Zuständige amtliche Fachstelle',dataDate:'Nicht abgerufen',spatialResolution:'UNKNOWN',availabilityStatus:'MANUAL_IMPORT_REQUIRED',hazardClass:'UNKNOWN',renovationRelevance:'Standortabhängig prüfen.',recommendedExpertCheck:'Zuständige Karten und Gutachten ermitteln.'}];
    const area=changed?null:positiveNumber(footprintArea);
    const levels=changed?null:positiveNumber(floorsCount,true);
    const height=found?positiveNumber(tags.height??''):null;
    const osmLevels=found?positiveNumber(tags['building:levels']??'',true):null;
    const gaps=[...(!match?['Koordinaten fehlen']:[]),...(!found?['Kein eindeutig adressbezogenes OSM-Gebäude bestätigt']:[]),...(year===null?['Baujahr fehlt']:[]),...(area===null?['Grundfläche nicht dokumentiert']:[]),'Standortgefahren und technische Eigenschaften fachlich prüfen'];
    updateBuilding(activeProject.id,activeBuilding.id,{
      location:{street:street.trim(),houseNumber:houseNumber.trim(),postalCode:postalCode.trim(),city:city.trim(),country:country.trim(),stateRegion:region,latitude:match?.lat??null,longitude:match?.lon??null,geocodingStatus:match?(manual?'MANUAL':'VERIFIED'):'UNAVAILABLE',geocodingSource:match?source:undefined,geocodedAt:match?date:undefined,confirmedDisplayName:match?.displayName,ambiguityMatches:undefined},
      geometry:{...activeBuilding.geometry,footprintAreaM2:area,floorsCount:levels??osmLevels,buildingHeightM:height,roofShape:found?tags['roof:shape']??null:null,grossFloorAreaM2:changed?null:activeBuilding.geometry.grossFloorAreaM2,status:area!==null||levels!==null?'USER_PROVIDED':found&&(height!==null||osmLevels!==null||!!tags['roof:shape'])?'SOURCE_DATA':'UNKNOWN',sourceLabel:area!==null||levels!==null?'Manuelle Nutzereingabe':found?'OSM Adressabgleich – nicht vermessen':undefined},
      profile:{...activeBuilding.profile,constructionYear:year,constructionYearUnknown:year===null,buildingAgeClass:typology.ageClass,buildingType,buildingUsage,typicalAgeMaterials:typology.materials,potentialEnergyWeaknesses:typology.weaknesses,potentialPollutantHints:typology.pollutants,renovationHistoryNote:renovationHistory,renovationDataGaps:gaps,aiBriefing:undefined},
      climateRisks:changed||!activeBuilding.climateRisks.length?baseRisks:activeBuilding.climateRisks,
      environmentalRisks:changed?[]:activeBuilding.environmentalRisks,
      siteRiskEvidence:changed?[]:activeBuilding.siteRiskEvidence,
      gisLayersSnapshot:{osmBuildingFound:found,osmTags:tags,nearbyFeatures:nearby,lastCheckedAt:retrievedAt||new Date().toISOString(),osmStatus,candidateCount:candidates}
    },'GIS-Standortprüfung: '+(match?'Nutzerbestätigung':'UNKNOWN')+'; Overpass '+osmStatus);
    if(changed){setFootprintArea('');setFloorsCount('');}setPending(null);setAnalyzing(false);setGeoStatusMsg((match?'Standort gespeichert.':'Adresse ohne Koordinaten gespeichert.')+' Overpass: '+osmStatus+'. '+(found?'Adressbezogene Tags sind Hinweise, keine Vermessung.':'Keine Gebäudeeigenschaften aus Nachbarobjekten übernommen.')+(changed?' Alte standortbezogene Daten zurückgesetzt.':''));
  };
  const saveManual=()=>{
    const lat=parseCoordinate(manualLat),lon=parseCoordinate(manualLon);
    if(!validCoordinates(lat,lon)){setGeoStatusMsg('Gültige Koordinaten eingeben (Breite −90…90, Länge −180…180).');return;}
    void saveLocation({lat:lat!,lon:lon!,displayName:[street,houseNumber,city].join(' '),state:manualRegion.trim()||null},'Manuelle Koordinaten (Nutzereingabe)',new Date().toISOString(),true);
  };

  const generateAiBriefing = async () => {
    if(addressDirty||!validateInputs()||(yearUnknown?null:validYear(yearInput))!==activeBuilding.profile.constructionYear){setBriefingError('Adresse und Baujahr zuerst speichern; keine Mischung alter und neuer Daten.');return;}
    if(!window.confirm('Gebäudedaten an Google Gemini übertragen? Nur synthetische oder freigegebene, nicht vertrauliche und nicht personenbezogene Daten.'))return;
    const op=++operationRef.current;
    setBriefingLoading(true);
    setBriefingError(null);
    try {
      const res = await fetch('/api/ai/building-briefing', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json','X-ResourceLoop-Consent':'acknowledged' },
        body: JSON.stringify({
          language,
          address: `${street} ${houseNumber}, ${postalCode} ${city}, ${country}`,
          constructionYear: yearUnknown || !yearInput ? null : Number(yearInput),
          buildingType,
          buildingUsage,
          geometrySummary: `Grundfläche: ${activeBuilding.geometry.footprintAreaM2 ?? 'UNBEKANNT'} m², Geschosse: ${
            activeBuilding.geometry.floorsCount ?? 'UNBEKANNT'
          }, Dach: ${activeBuilding.geometry.roofShape ?? 'UNBEKANNT'}`,
          knownMaterials: [], // Baualters-Typologien sind keine dokumentierten Materialien.
          climateRisksSummary: activeBuilding.climateRisks
            .map((r) => `${r.label}: ${r.hazardClass} (${r.availabilityStatus})`)
            .join('; '),
          renovationHistoryNote: renovationHistory,
        }),
      });
      const data = await res.json();
      if(op!==operationRef.current)return;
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
      if(op===operationRef.current)setBriefingLoading(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#101714]/10 pb-5">
        <div>
          <h1 className="text-2xl font-semibold text-[#101714]">01 · Building Intelligence</h1>
          <p className="text-sm text-[#6E8276] mt-1">
            Automatisierte Vorbereitung der Gebäude-, Standort- und Klimarisikoanalyse vor der Bauteilerfassung (Pilotregion NRW).
          </p>
        </div>

        <button
          type="button"
          onClick={runBuildingAnalysis}
          disabled={analyzing||briefingLoading}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md bg-[#063D2F] text-white text-xs font-medium hover:bg-[#101714] disabled:opacity-50 whitespace-nowrap"
        >
          {analyzing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Compass className="w-4 h-4 text-[#C6A45A]" />}
          <span>Adresse suchen</span>
        </button>
      </div>

      {geoStatusMsg && (
        <div className="p-3.5 rounded-md bg-white border border-[#101714]/15 text-xs text-[#101714] flex items-center gap-2">
          <MapPin className="w-4 h-4 text-[#063D2F] shrink-0" />
          <span>{geoStatusMsg}</span>
        </div>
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

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-[#6E8276] mb-1">Gebäudetyp</label>
              <input
                type="text"
                value={buildingType}
                onChange={(e) => setBuildingType(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-[#101714]/20 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs text-[#6E8276] mb-1">Nutzung</label>
              <input
                type="text"
                value={buildingUsage}
                onChange={(e) => setBuildingUsage(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-[#101714]/20 rounded-md"
              />
            </div>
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

          {pending&&pending.key===currentKey&&<div className="p-3 rounded bg-[#F7F5EF] space-y-2 text-xs"><strong>Adresskandidaten (nicht automatisch übernommen)</strong>{pending.matches.map((m,i)=><button key={i} type="button" disabled={analyzing||briefingLoading||m.precision!=='ADDRESS'} onClick={()=>void saveLocation(m,pending.source,pending.date,false)} className="block w-full text-left border p-2 rounded disabled:opacity-50">{m.displayName} · {m.precision==='ADDRESS'?'Adresskandidat bestätigen':'Ungefähr – manuell prüfen'}</button>)}</div>}
          <div className="space-y-2 text-xs border-t pt-3">
            <p>Adresse und Koordinaten werden bei externen GIS-Abfragen an die konfigurierten Anbieter übermittelt. Nur zulässige, nicht vertrauliche Daten verwenden.</p>
            <div className="grid grid-cols-2 gap-2"><label>Breitengrad<input className="w-full border rounded p-2" value={manualLat} onChange={e=>setManualLat(e.target.value)}/></label><label>Längengrad<input className="w-full border rounded p-2" value={manualLon} onChange={e=>setManualLon(e.target.value)}/></label></div>
            <label>Bundesland / Region (manuell)<input className="w-full border rounded p-2" value={manualRegion} onChange={e=>setManualRegion(e.target.value)}/></label>
            <button type="button" disabled={analyzing||briefingLoading} onClick={saveManual} className="border rounded p-2 mr-2">Manuelle Koordinaten speichern</button>
            <button type="button" disabled={analyzing||briefingLoading} onClick={()=>void saveLocation(null,'','',true)} className="border rounded p-2">Adresse ohne Koordinaten speichern</button>
            {confirmedLocation&&!addressDirty&&<button type="button" disabled={analyzing||briefingLoading} onClick={()=>void saveLocation({lat:activeBuilding.location.latitude!,lon:activeBuilding.location.longitude!,displayName:activeBuilding.location.confirmedDisplayName??activeBuilding.name,state:activeBuilding.location.stateRegion},activeBuilding.location.geocodingSource??'Nutzereingabe',activeBuilding.location.geocodedAt??new Date().toISOString(),activeBuilding.location.geocodingStatus==='MANUAL')} className="border rounded p-2">Gebäudedaten speichern / GIS aktualisieren</button>}
            {addressDirty&&<p className="font-semibold">Ungespeicherte Adresse – die Karte zeigt nur den zuletzt gespeicherten Standort.</p>}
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
                {confirmedLocation
                  ? `${activeBuilding.location.latitude!.toFixed(5)}, ${activeBuilding.location.longitude!.toFixed(5)}`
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
                disabled={!nrw}
                title={!nrw?'Nur für bestätigten Standort in NRW':'ALKIS Kartenüberlagerung'}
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

          <div
            ref={mapContainerRef}
            className="w-full h-[340px] lg:flex-1 rounded border border-[#101714]/15 z-10"
          />

          {!confirmedLocation&&<p className="text-xs">Übersichtskarte ohne bestätigten Gebäudestandort.</p>}
          {tileError&&<p role="status" className="text-xs">Mindestens eine Kartenkachel konnte nicht geladen werden. Kartenebene nicht als bestätigt behandeln.</p>}
          <p className="text-xs">Satelliten-/Luftbilder: Aufnahmezeit nicht automatisch ermittelt. ALKIS ist eine Kartenüberlagerung, keine Vermessung.</p>
          {activeBuilding.gisLayersSnapshot && (
            <div className="text-[11px] text-[#6E8276] flex flex-wrap gap-x-4 gap-y-1">
              <span>
                OSM-Adresszuordnung: {activeBuilding.gisLayersSnapshot.osmBuildingFound ? 'Adressbezogene Tags gefunden (unverifiziert)' : 'UNKNOWN'} · {activeBuilding.gisLayersSnapshot.osmStatus??'Altbestand / nicht geprüft'} · Kandidaten: {activeBuilding.gisLayersSnapshot.candidateCount??'UNKNOWN'}
              </span>
              {activeBuilding.gisLayersSnapshot.nearbyFeatures.length > 0 && (
                <span>Umfeld: {activeBuilding.gisLayersSnapshot.nearbyFeatures.slice(0, 3).join(' · ')}</span>
              )}
            </div>
          )}
        </section>
      </div>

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
              <span className="font-semibold text-[#101714]">Typische Materialien (Baualters-Hypothese)</span>
              <TrustStatusLabel status="AI_HYPOTHESIS" />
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
              Fehlende Geodaten werden strikt als UNKNOWN geführt und niemals als geringes Risiko interpretiert. Kein Ersatz für ein Gebäudeschadensgutachten.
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
                    <div>{risk.sourceName}</div>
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

      <SiteRiskPanel key={activeBuilding.id+'-'+activeBuilding.location.latitude+'-'+activeBuilding.location.longitude+'-'+activeBuilding.location.street+'-'+activeBuilding.location.houseNumber} />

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
