import React, { useEffect, useRef, useState } from 'react';
import {MAX_SCAN_BYTES,MAX_SCAN_FILES,validImageMime,validatePhotos,validateScanOutput,canSuggest,validateMeasuredGeometry,validateDocumentInput,validateDocumentOutput,MAX_DOCUMENT_TEXT,type ScanOutput} from '../engine/scanner';
import * as XLSX from 'xlsx';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  FileSpreadsheet,
  FileText,
  Loader2,
  Plus,
  QrCode,
  Upload,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { TrustStatusLabel } from '../components/ui/TrustBadge';
import type { Component, ComponentCategory } from '../types/resourceloop';

type ScanResultState=ScanOutput&{model:string;analyzedAt:string};

// Local decoding before any external transmission. Signature checks remain separate.
async function decodeLocalImage(blob:Blob){
  if(typeof createImageBitmap!=='function')throw new Error('Lokale Bilddekodierung in diesem Browser nicht verfügbar.');
  const bitmap=await createImageBitmap(blob);
  try{
    if(!bitmap.width||!bitmap.height||bitmap.width*bitmap.height>24_000_000)throw new Error('Bildabmessungen ungültig oder über 24 Megapixel.');
  }finally{bitmap.close();}
}

export const SmartScannerView: React.FC = () => {
  const { activeProject, activeBuilding, addComponent, addDocument, setActiveNav, language, logAudit, state } =
    useWorkspace();

  const [mode, setMode] = useState<'SCANNER' | 'EXCEL' | 'DOCUMENT'>('SCANNER');

  // Multimodal Scanner State
  const [photos, setPhotos] = useState<Array<{ dataUrl: string; mimeType: string; name: string }>>([]);
  const [userHint, setUserHint] = useState('');
  const [qrCodeText, setQrCodeText] = useState('');
  const [scaleCalibrated, setScaleCalibrated] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [scanResult, setScanResult] = useState<ScanResultState | null>(null);

  // Manual editable confirmation fields for Product Twin creation
  const [compName, setCompName] = useState('');
  const [compCategory, setCompCategory] = useState<ComponentCategory>('CUSTOM');
  const [compManufacturer, setCompManufacturer] = useState('');
  const [compZone, setCompZone] = useState('Bestandsbereich');
  const [compFloor, setCompFloor] = useState('EG');
  const [compLength, setCompLength] = useState('');
  const [compHeight, setCompHeight] = useState('');
  const [compOpening, setCompOpening] = useState('');
  const [confirmed,setConfirmed]=useState(false);
  const [confirmedNote,setConfirmedNote]=useState('');
  const [measurementSource,setMeasurementSource]=useState('');
  const [sendConsent,setSendConsent]=useState(false);
  const [uploading,setUploading]=useState(false);
  const scanSeq=useRef(0);
  const docSeq=useRef(0);
  const docAbort=useRef<AbortController|null>(null);
  const contextKey=activeProject?.id+'|'+activeBuilding?.id;
  const currentContext=useRef(contextKey);currentContext.current=contextKey;
  const [compConfirmedMsg, setCompConfirmedMsg] = useState<string | null>(null);

  // Camera capture
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const streamRef = useRef<MediaStream | null>(null);

  // Excel Wizard State
  const [workbook, setWorkbook] = useState<XLSX.WorkBook | null>(null);
  const [sheetNames, setSheetNames] = useState<string[]>([]);
  const [selectedSheet, setSelectedSheet] = useState('');
  const [sheetRows, setSheetRows] = useState<Array<Record<string, unknown>>>([]);
  const [sheetHeaders, setSheetHeaders] = useState<string[]>([]);
  const [colMap, setColMap] = useState({
    name: '',
    category: '',
    lengthM: '',
    heightM: '',
    openingM2: '',
    quantity: '',
    manufacturer: '',
  });
  const [excelImportMsg, setExcelImportMsg] = useState<string | null>(null);

  // Document Intelligence State
  const [docType, setDocType] = useState<'DATASHEET' | 'EPD' | 'OFFER' | 'BOQ' | 'TEST_REPORT'>('DATASHEET');
  const [docLoading, setDocLoading] = useState(false);
  const [docError, setDocError] = useState<string | null>(null);
  const [docResult, setDocResult] = useState<{
    fileName: string;
    summary: string;
    extractedItems: Array<{ field: string; value: string; unit?: string; pageRef?: string; legibility: 'CLEAR' | 'AMBIGUOUS' | 'ILLEGIBLE' }>;
  } | null>(null);

  useEffect(()=>{docSeq.current++;docAbort.current?.abort();setDocLoading(false);setDocError(null);scanSeq.current++;setPhotos([]);setScanResult(null);setScanError(null);setCompName('');setCompCategory('CUSTOM');setCompManufacturer('');setCompLength('');setCompHeight('');setCompOpening('');setConfirmed(false);setConfirmedNote('');setMeasurementSource('');setSendConsent(false);setScanning(false);setUploading(false);setCompConfirmedMsg(null);setUserHint('');setQrCodeText('');setWorkbook(null);setSheetRows([]);setDocResult(null);setScaleCalibrated(false);streamRef.current?.getTracks().forEach(t=>t.stop());streamRef.current=null;setCameraActive(false);return()=>{docSeq.current++;docAbort.current?.abort();scanSeq.current++;streamRef.current?.getTracks().forEach(t=>t.stop());};},[contextKey]);
  useEffect(()=>{scanSeq.current++;setScanResult(null);setConfirmed(false);setCompConfirmedMsg(null);setScanning(false);},[photos,userHint,qrCodeText,scaleCalibrated]);

  if (!activeProject || !activeBuilding) {
    return (
      <div className="bg-white border border-[#101714]/10 rounded-md p-8 text-center text-sm text-[#6E8276]">
        Bitte zuerst ein Projekt und Gebäude auswählen.
      </div>
    );
  }

  const handlePhotoUpload=async(e:React.ChangeEvent<HTMLInputElement>)=>{
    const files=Array.from(e.target.files??[]);e.target.value='';if(!files.length)return;
    if(photos.length+files.length>MAX_SCAN_FILES||files.some(p=>!validImageMime(p.type))||files.reduce((n,p)=>n+p.size,0)>MAX_SCAN_BYTES){setScanError('Maximal vier JPEG/PNG/WebP-Aufnahmen; insgesamt 2 MiB. PDF bitte im Dokumentmodus.');return;}
    setUploading(true);setScanError(null);const context=contextKey;
    try{for(const file of files)await decodeLocalImage(file);
    const added=await Promise.all(files.map(file=>new Promise<{dataUrl:string;mimeType:string;name:string}>((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve({dataUrl:String(reader.result),mimeType:file.type,name:file.name});reader.onerror=reject;reader.readAsDataURL(file);})));
    if(currentContext.current!==context)return;
    const next=[...photos,...added];if(!validatePhotos(next)){setScanError('Bildformat oder Gesamtgröße ungültig. Bitte Bilder verkleinern.');return;}setPhotos(next);}
    catch{if(currentContext.current===context)setScanError('Datei nicht lesbar.');}finally{if(currentContext.current===context)setUploading(false);}
  };

  const startCamera = async () => {
    try {
      const context=contextKey;
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      if(currentContext.current!==context){stream.getTracks().forEach(t=>t.stop());return;}
      streamRef.current = stream;
      setCameraActive(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      }, 50);
    } catch {
      setScanError('Kamerazugriff im Browser nicht verfügbar oder abgelehnt. Bitte Foto-Upload nutzen.');
    }
  };

  const capturePhoto = () => {
    if (!videoRef.current || photos.length>=MAX_SCAN_FILES || scanning || uploading) return;
    const canvas = document.createElement('canvas');
    const w=videoRef.current.videoWidth||640,h=videoRef.current.videoHeight||480,factor=Math.min(1,1280/Math.max(w,h));
    canvas.width=Math.round(w*factor);canvas.height=Math.round(h*factor);
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.88);
      const next=[...photos,{dataUrl,mimeType:'image/jpeg',name:'kamera-'+Date.now()+'.jpg'}];if(validatePhotos(next))setPhotos(next);else setScanError('Gesamtgröße überschritten. Andere Aufnahme entfernen.');
    }
    stopCamera();
  };

  const stopCamera = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setCameraActive(false);
  };

  const runGeminiScan=async()=>{
    if(!sendConsent||!validatePhotos(photos)){setScanError('Einwilligung zur Übermittlung und 1–4 gültige Fotos (max. 2 MiB) erforderlich.');return;}
    const op=++scanSeq.current;setScanning(true);setScanError(null);setScanResult(null);setConfirmed(false);setCompConfirmedMsg(null);
    try{
      for(const photo of photos){await decodeLocalImage(await (await fetch(photo.dataUrl)).blob());if(op!==scanSeq.current)return;}
      const primary=photos[0];const res=await fetch('/api/ai/scan',{method:'POST',headers:{'Content-Type':'application/json','X-ResourceLoop-Consent':'acknowledged'},body:JSON.stringify({language,imageBase64:primary.dataUrl,mimeType:primary.mimeType,additionalImages:photos.slice(1).map(p=>({imageBase64:p.dataUrl,mimeType:p.mimeType})),userHint:[userHint,qrCodeText].filter(Boolean).join(' | ').slice(0,1000),scaleCalibrated:false})});
      const data=await res.json();if(op!==scanSeq.current)return;
      if(!res.ok){setScanError(data.error||'Scanner-Analyse fehlgeschlagen.');return;}
      const parsed=validateScanOutput(data,photos.length);
      if(!parsed||typeof data.model!=='string'||typeof data.analyzedAt!=='string'){setScanError('Ungültige KI-Antwort. Keine Übernahme.');return;}
      setScanResult({...parsed,model:data.model,analyzedAt:data.analyzedAt});
      if(canSuggest(parsed)){setCompName(parsed.componentType||parsed.componentClass||'');const cls=parsed.componentClass.toLowerCase();setCompCategory(cls.includes('fenster')||cls.includes('window')?'WINDOW':cls.includes('tür')||cls.includes('door')?'DOOR':cls.includes('innenwand')||cls.includes('partition')?'INTERIOR_WALL':cls.includes('fassade')||cls.includes('facade')?'FACADE_ELEMENT':'CUSTOM');}
      else{setCompName('');setCompCategory('CUSTOM');setScanError('Bildzuordnung oder Bildqualität unklar. Aufnahmen prüfen oder getrennt manuell erfassen.');}
      logAudit({projectId:activeProject.id,entityType:'COMPONENT',entityId:activeBuilding.id,action:'SMART_SCAN_EXECUTED',actor:state.currentUser.name,role:state.currentUser.role,details:'KI-Hypothese, Modell '+data.model+', '+photos.length+' Aufnahmen; keine Fachfreigabe.'});
    }catch{if(op===scanSeq.current)setScanError('Scanner nicht erreichbar. Manuelle Erfassung möglich.');}finally{if(op===scanSeq.current)setScanning(false);}
  };

  const confirmAndCreateProductTwin = () => {
    const measured=validateMeasuredGeometry(compLength,compHeight,compOpening);
    if(scanning||uploading||!confirmed||!compName.trim()||!measurementSource.trim()||!measured){setScanError('Bauteilbezeichnung, manuell dokumentierte Maße, Messquelle und ausdrückliche Bestätigung erforderlich.');return;}
    if(scanResult&&!canSuggest(scanResult)){setScanError('Konflikt/unklare Fotos: Aufnahmen trennen oder KI-Ergebnis verwerfen und manuell erfassen.');return;}
    const {lengthM,heightM,openingAreaM2}=measured;

    const compId = `comp-${Date.now()}`;
    const newComp: Component = {
      id: compId,
      projectId: activeProject.id,
      buildingId: activeBuilding.id,
      zoneName: compZone,
      floor: compFloor,
      componentGroup: compCategory,
      category: compCategory,
      name: compName || 'Manuell bestätigtes Bauteil',
      manufacturer: compManufacturer || 'Unbekannt',
      productDesignation: 'Bestandserfassung – Typenschild prüfen',
      installationYear: null, // Gebäudealter ist kein belegtes Einbaujahr des Bauteils.
      dimensions: {
        lengthM,
        heightM,
        openingAreaM2,
        quantityCount: 1,
        unitLabel: 'Element',
        geometryNote: measurementSource.trim(),
      },
      layers: [],
      conditionRating: 'UNKNOWN',
      conditionNote: confirmedNote.trim() || 'UNKNOWN – keine bestätigte Sichtbeobachtung.',
      connectionType: 'Vor Ort prüfen',
      disassemblyRating: 'UNKNOWN',
      remainingServiceLifeYears: null,
      technicalProofs: [],
      openInspectionRequirements:
        scanResult?.requiredFollowUpQuestions ?? ['Materialschichten und Rohdichte im Product Twin ergänzen'],
      photos: photos.map((p, idx) => ({
        id: 'ph-'+compId+'-'+idx,
        url: p.dataUrl,
        caption: p.name,
        capturedAt: new Date().toISOString(),
        scaleCalibrated:false,
      })),
      documentIds: [],
      observations: {manualGeometry:{id:'obs-'+compId,fieldPath:'dimensions',value:measured,status:'USER_PROVIDED',sourceLabel:measurementSource.trim(),history:[]}},
      hypotheses: scanResult
        ? [
            {
              id: `hyp-${Date.now()}`,
              componentId: compId,
              proposedClass: scanResult.componentClass,
              proposedMaterial: scanResult.materialHints.join(', '),
              evidence: scanResult.evidence,
              uncertainties: scanResult.uncertainties,
              unobservableProperties: scanResult.unobservableProperties,
              requiredFollowUpQuestions: scanResult.requiredFollowUpQuestions,
              recommendedAdditionalPhotos: scanResult.recommendedAdditionalPhotos,
              scannerModel:scanResult.model,
              scanImageObservations:scanResult.imageObservations,
              scanSameComponent:scanResult.sameComponent,
              scanPhotoIds:photos.map((_,idx)=>'ph-'+compId+'-'+idx),
              status: 'UNCONFIRMED_AI',
              createdAt: new Date().toISOString(),
            },
          ]
        : [],
      version: 1,
      updatedAt: new Date().toISOString(),
    };

    addComponent(activeProject.id, newComp);
    setConfirmed(false);setCompConfirmedMsg('Bauteil gespeichert. KI-Material- und Schadenshypothesen bleiben unbestätigt.');
  };

  // Excel Handlers
  const handleExcelUpload = (e:React.ChangeEvent<HTMLInputElement>)=>{e.target.value='';setExcelImportMsg('Import vorübergehend gesperrt: Sicherheitsupdate der Tabellenbibliothek erforderlich. Manuell erfassen.');};

  const loadSheet = (wb: XLSX.WorkBook, sheetName: string) => {
    setSelectedSheet(sheetName);
    const ws = wb.Sheets[sheetName];
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, { defval: '' });
    setSheetRows(rows);
    const headers = rows.length > 0 ? Object.keys(rows[0]) : [];
    setSheetHeaders(headers);
    setColMap({
      name: headers.find((h) => /name|bauteil|bezeichnung/i.test(h)) ?? headers[0] ?? '',
      category: headers.find((h) => /kategorie|typ|class/i.test(h)) ?? '',
      lengthM: headers.find((h) => /länge|length|breite/i.test(h)) ?? '',
      heightM: headers.find((h) => /höhe|height/i.test(h)) ?? '',
      openingM2: headers.find((h) => /öffnung|opening/i.test(h)) ?? '',
      quantity: headers.find((h) => /anzahl|menge|qty|count/i.test(h)) ?? '',
      manufacturer: headers.find((h) => /hersteller|manufacturer/i.test(h)) ?? '',
    });
  };

  const validatedExcelRows = sheetRows.map((row, idx) => {
    const rowName = String(row[colMap.name] ?? '').trim();
    const l = String(row[colMap.lengthM]??'').trim()?Number(row[colMap.lengthM]):NaN;
    const h = String(row[colMap.heightM]??'').trim()?Number(row[colMap.heightM]):NaN;
    const op = String(row[colMap.openingM2]??'').trim()?Number(row[colMap.openingM2]):NaN;
    const qty = String(row[colMap.quantity]??'').trim()?Number(row[colMap.quantity]):NaN;
    const isDuplicate = activeProject.components.some((c) => c.name.toLowerCase() === rowName.toLowerCase());

    const rowErrors: string[] = [];
    if (!rowName) rowErrors.push('Name fehlt');
    if (!Number.isFinite(l) || l <= 0 || !Number.isFinite(h) || h <= 0) rowErrors.push('Ungültige Länge/Höhe');
    if (!Number.isFinite(op) || op < 0 || op > l * h) rowErrors.push('Öffnungsfläche > Bruttofläche oder negativ');
    if (!Number.isFinite(qty) || qty <= 0) rowErrors.push('Ungültige Anzahl');

    return { idx, row, rowName, l, h, op, qty, isDuplicate, rowErrors };
  });

  const importValidatedExcel = () => {
    const valid = validatedExcelRows.filter((r) => r.rowErrors.length === 0 && !r.isDuplicate);
    valid.forEach((r) => {
      addComponent(activeProject.id, {
        id: `comp-xl-${Date.now()}-${r.idx}`,
        projectId: activeProject.id,
        buildingId: activeBuilding.id,
        zoneName: 'Excel-Import',
        floor: 'Bestand',
        componentGroup: 'Importiert',
        category: 'CUSTOM',
        name: r.rowName,
        manufacturer: colMap.manufacturer ? String(r.row[colMap.manufacturer] || 'Unbekannt') : 'Unbekannt',
        productDesignation: 'XLSX/CSV-Import',
        installationYear: null,
        dimensions: {
          lengthM: r.l,
          heightM: r.h,
          openingAreaM2: r.op,
          quantityCount: r.qty,
          unitLabel: 'Stk',
        },
        layers: [],
        conditionRating: 'UNKNOWN',
        conditionNote: 'Aus Tabelle importiert — vor Ort verifizieren.',
        connectionType: 'Unbekannt',
        disassemblyRating: 'UNKNOWN',
        remainingServiceLifeYears: null,
        technicalProofs: [],
        openInspectionRequirements: ['Materialschichten & Rohdichten ergänzen'],
        photos: [],
        documentIds: [],
        observations: {},
        hypotheses: [],
        version: 1,
        updatedAt: new Date().toISOString(),
      });
    });
    setExcelImportMsg(`${valid.length} Bauteile validiert und in den Product Twin importiert.`);
  };

  // Document Intelligence Handler
  const handleDocumentUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file=e.target.files?.[0];e.target.value='';
    if(!file||docLoading)return;
    const mimeType=file.type;
    if(file.size===0||file.size>MAX_SCAN_BYTES||!['application/pdf','image/jpeg','image/png','text/plain','text/csv'].includes(mimeType)){setDocError('Nur nichtleere PDF/JPEG/PNG/Text/CSV bis 2 MiB.');return;}
    if(!window.confirm('Dokumentinhalt an Google Gemini übertragen? Nur synthetische oder freigegebene, nicht vertrauliche und nicht personenbezogene Daten verwenden.'))return;
    const op=++docSeq.current,context=contextKey,projectId=activeProject.id,documentType=docType;
    const controller=new AbortController();docAbort.current?.abort();docAbort.current=controller;
    const current=()=>op===docSeq.current&&context===currentContext.current&&!controller.signal.aborted;
    setDocLoading(true);setDocError(null);setDocResult(null);
    try{
      const payload:{language:typeof language;fileName:string;documentType:typeof docType;mimeType:string;textContent?:string;fileBase64?:string}={language,fileName:file.name,documentType,mimeType};
      if(mimeType==='text/plain'||mimeType==='text/csv'){
        payload.textContent=await file.text();
        if(payload.textContent.length>MAX_DOCUMENT_TEXT)throw Error('Textdatei zu lang (maximal 40.000 Zeichen); bitte aufteilen.');
      }else{
        if(mimeType.startsWith('image/'))await decodeLocalImage(file);
        payload.fileBase64=await new Promise<string>((resolve,reject)=>{
          const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=reject;reader.readAsDataURL(file);
        });
      }
      if(!current())return;
      if(!validateDocumentInput(payload))throw Error('Dokumentformat, Signatur oder Inhalt ungültig.');
      const res=await fetch('/api/ai/document-extract',{method:'POST',headers:{'Content-Type':'application/json','X-ResourceLoop-Consent':'acknowledged'},body:JSON.stringify(payload),signal:controller.signal});
      const data=await res.json();if(!current())return;
      if(!res.ok){setDocError(typeof data?.error==='string'?data.error:'Dokumentanalyse fehlgeschlagen.');return;}
      const parsed=validateDocumentOutput(data);
      if(!parsed||data?.status!=='AI_HYPOTHESIS'){setDocError('Ungültige oder nicht gekennzeichnete KI-Antwort. Keine Übernahme.');return;}
      setDocResult({fileName:file.name,summary:parsed.summary,extractedItems:parsed.extractedItems});
      addDocument(projectId,{id:'doc-'+crypto.randomUUID(),projectId,title:file.name,documentType,fileName:file.name,uploadedAt:new Date().toISOString(),extractedSummary:parsed.summary,extractedItems:parsed.extractedItems,status:parsed.status});
    }catch(err){if(current())setDocError(err instanceof Error?err.message:'Fehler beim Dokument-Upload');}
    finally{if(current()){setDocLoading(false);docAbort.current=null;}}
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#101714]/10 pb-5">
        <div>
          <h1 className="text-2xl font-semibold text-[#101714]">02 · Smart Scanner & Document Intelligence</h1>
          <p className="text-sm text-[#6E8276] mt-1">
            Multimodale Bauteilerfassung, Dokumentenextraktion und validierter XLSX/CSV-Import in den Product Twin.
          </p>
        </div>

        <div className="inline-flex items-center p-1 bg-white border border-[#101714]/10 rounded-md self-start">
          {(
            [
              { id: 'SCANNER', label: 'Foto / Kamera', icon: Camera },
              { id: 'EXCEL', label: 'XLSX / CSV Import', icon: FileSpreadsheet },
              { id: 'DOCUMENT', label: 'PDF / Datenblatt', icon: FileText },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setMode(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                  mode === tab.id ? 'bg-[#101714] text-white' : 'text-[#6E8276] hover:text-[#101714]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* MODE 1: MULTIMODAL SMART SCANNER */}
      {mode === 'SCANNER' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Capture & Inputs */}
          <section className="lg:col-span-5 bg-white border border-[#101714]/10 rounded-md p-5 space-y-4">
            <h2 className="text-sm font-semibold text-[#101714]">Erfassung & Eingaben</h2>

            <div className="flex flex-wrap gap-2">
              <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-md border border-[#101714]/20 bg-[#F7F5EF] text-xs font-medium cursor-pointer hover:border-[#063D2F]">
                <Upload className="w-3.5 h-3.5" />
                <span>Fotos wählen (max. 4 / 2 MiB)</span>
                <input
                  type="file"
                  multiple
                  accept="image/jpeg,image/png,image/webp"
                  disabled={scanning||uploading}
                  onChange={handlePhotoUpload}
                  className="hidden"
                />
              </label>

              {!cameraActive ? (
                <button
                  type="button"
                  onClick={startCamera}
                  disabled={scanning||uploading||photos.length>=MAX_SCAN_FILES}
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-md border border-[#101714]/20 bg-white text-xs font-medium hover:bg-[#F7F5EF]"
                >
                  <Camera className="w-3.5 h-3.5" />
                  <span>Kamera starten</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={capturePhoto}
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-md bg-[#063D2F] text-white text-xs font-medium"
                >
                  <Camera className="w-3.5 h-3.5" />
                  <span>Foto aufnehmen</span>
                </button>
              )}
            </div>

            {cameraActive && (
              <div className="rounded overflow-hidden border border-[#101714]/20 bg-black">
                <video ref={videoRef} autoPlay playsInline className="w-full h-56 object-cover" />
              </div>
            )}

            {photos.length > 0 && (
              <div className="grid grid-cols-3 gap-2">
                {photos.map((p, idx) => (
                  <div key={idx} className="relative border border-[#101714]/15 rounded overflow-hidden h-24 bg-[#F7F5EF]">
                    <button type="button" disabled={scanning||uploading} onClick={()=>setPhotos(prev=>prev.filter((_,i)=>i!==idx))} className="absolute top-0 right-0 bg-white rounded px-2 py-1 z-10 text-xs">Entfernen</button>
                    {p.mimeType.includes('pdf') ? (
                      <div className="h-full flex items-center justify-center text-[11px] font-mono p-2 text-center">
                        PDF: {p.name}
                      </div>
                    ) : (
                      <img src={p.dataUrl} alt={p.name} className="w-full h-full object-cover" />
                    )}
                  </div>
                ))}
              </div>
            )}

            <div>
              <label className="block text-xs text-[#6E8276] mb-1">
                QR-Code / Barcode / Typenschild-Text (optional)
              </label>
              <div className="flex items-center gap-2">
                <QrCode className="w-4 h-4 text-[#6E8276] shrink-0" />
                <input
                  type="text"
                  value={qrCodeText}
                  onChange={(e) => setQrCodeText(e.target.value)}
                  placeholder="z. B. DIN EN 1279-5 / Seriennummer"
                  className="w-full px-3 py-2 text-xs border border-[#101714]/20 rounded-md font-mono"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs text-[#6E8276] mb-1">Beobachtungsnotiz / Kontext</label>
              <textarea
                rows={2}
                value={userHint}
                onChange={(e) => setUserHint(e.target.value)}
                placeholder="z. B. Südfassade 2. OG, eloxiertes Profil, Dichtung porös"
                className="w-full px-3 py-2 text-xs border border-[#101714]/20 rounded-md"
              />
            </div>

            <label className="flex items-center gap-2 text-xs text-[#101714] cursor-pointer">
              <input
                type="checkbox"
                checked={scaleCalibrated}
                onChange={(e) => setScaleCalibrated(e.target.checked)}
              />
              <span>Maßstab sichtbar (nur Notiz; keine automatische Messung)</span>
            </label>

            <div className="p-3 rounded bg-[#F7F5EF] border border-[#101714]/10 text-[11px] text-[#6E8276]">
              Sicherheitsregel: Keine Ableitung verdeckter Schäden, exakter Materialzusammensetzungen oder Schadstofffreiheit aus Fotos.
            </div>

            <label className="flex gap-2 text-xs"><input type="checkbox" checked={sendConsent} onChange={e=>setSendConsent(e.target.checked)}/> Ich darf diese Bilder und Hinweise an Gemini übermitteln. Keine vertraulichen oder personenbezogenen Inhalte ohne Berechtigung.</label>
            <button
              type="button"
              onClick={runGeminiScan}
              disabled={scanning||uploading||!sendConsent||photos.length===0}
              className="w-full py-2.5 rounded-md bg-[#063D2F] text-white text-xs font-medium hover:bg-[#101714] disabled:opacity-40 inline-flex items-center justify-center gap-2"
            >
              {scanning ? <Loader2 className="w-4 h-4 animate-spin" /> : <Camera className="w-4 h-4 text-[#C6A45A]" />}
              <span>Mit Gemini Vision analysieren</span>
            </button>

            {scanError && (
              <div className="p-3 rounded border border-[#B91C1C]/30 bg-[#FEF2F2] text-xs text-[#B91C1C] flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{scanError}</span>
              </div>
            )}
          </section>

          {/* Right: Structured AI Hypothesis + Manual Correction & Twin Confirmation */}
          <section className="lg:col-span-7 bg-white border border-[#101714]/10 rounded-md p-5 space-y-5">
            <div className="flex items-center justify-between border-b border-[#101714]/10 pb-3">
              <h2 className="text-sm font-semibold text-[#101714]">
                Scanner-Ergebnis & Manuelle Korrektur
              </h2>
              <TrustStatusLabel status={scanResult ? 'AI_HYPOTHESIS' : 'USER_PROVIDED'} />
            </div>

            {scanResult ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs bg-[#F7F5EF] p-4 rounded border border-[#101714]/10">
                <div>
                  <div className="font-semibold text-[#063D2F]">Erkannte Evidenz & Merkmale</div>
                  <ul className="list-disc pl-4 mt-1 space-y-0.5">
                    {scanResult.evidence.map((e, i) => (
                      <li key={i}>{e}</li>
                    ))}
                    {scanResult.constructionFeatures.map((f, i) => (
                      <li key={`cf-${i}`}>{f}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <div className="font-semibold text-[#B91C1C]">Unsicherheiten & Nicht erkennbar</div>
                  <ul className="list-disc pl-4 mt-1 space-y-0.5">
                    {scanResult.uncertainties.map((u, i) => (
                      <li key={i}>{u}</li>
                    ))}
                    {scanResult.unobservableProperties.map((up, i) => (
                      <li key={`up-${i}`}>{up}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <div className="font-semibold text-[#101714]">Notwendige Rückfragen</div>
                  <ul className="list-disc pl-4 mt-1 space-y-0.5 text-[#6E8276]">
                    {scanResult.requiredFollowUpQuestions.map((q, i) => (
                      <li key={i}>{q}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <div className="font-semibold text-[#101714]">Empfohlene Zusatzfotos</div>
                  <ul className="list-disc pl-4 mt-1 space-y-0.5 text-[#6E8276]">
                    {scanResult.recommendedAdditionalPhotos.map((ph, i) => (
                      <li key={i}>{ph}</li>
                    ))}
                  </ul>
                </div>
              </div>
            ) : (
              <div className="text-xs text-[#6E8276]">
                Laden Sie Fotos hoch und starten Sie die Analyse, oder erfassen Sie ein Bauteil direkt manuell unten.
              </div>
            )}

            {scanResult&&<div className="space-y-2 text-xs border p-3 rounded"><strong>Modell: {scanResult.model} · {scanResult.analyzedAt}</strong><p>Objektzuordnung: {scanResult.sameComponent} · Materialhypothesen: {scanResult.materialHints.join('; ')||'UNKNOWN'}</p><p>Hersteller-/Typenschildhinweis: {scanResult.manufacturerHints} / {scanResult.nameplateInfo}</p>{scanResult.imageObservations.map(o=><div key={o.imageIndex} className="border rounded p-2"><strong>Foto {o.imageIndex} · {o.quality}</strong><p>Merkmale: {o.visibleFeatures.join('; ')||'UNKNOWN'}</p><p>Sichtbare Schadensmerkmale: {o.visibleDamages.join('; ')||'UNKNOWN'}</p><p>Materialhypothesen: {o.materialHints.join('; ')||'UNKNOWN'}</p><p>Unsicherheit: {o.uncertainties.join('; ')||'Nicht angegeben'}</p></div>)}<button type="button" onClick={()=>{setScanResult(null);setCompName('');setCompCategory('CUSTOM');setConfirmed(false);}} className="border rounded p-2">KI-Ergebnis verwerfen / manuell erfassen</button></div>}
            {/* Editable Confirmation Form -> Creates Product Twin */}
            <div className="space-y-3 pt-2">
              <div className="text-xs font-semibold text-[#101714]">
                Menschliche Prüfung & Korrektur vor Übernahme in den Product Twin
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block text-[#6E8276] mb-1">Bauteilbezeichnung *</label>
                  <input
                    type="text"
                    value={compName}
                    onChange={(e) => setCompName(e.target.value)}
                    placeholder="z. B. Aluminium-Fassadenelement F-202"
                    className="w-full px-3 py-2 border border-[#101714]/20 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-[#6E8276] mb-1">Bauteilkategorie</label>
                  <select
                    value={compCategory}
                    onChange={(e) => setCompCategory(e.target.value as ComponentCategory)}
                    className="w-full px-3 py-2 border border-[#101714]/20 rounded-md bg-white"
                  >
                    <option value="FACADE_ELEMENT">Fassadenelement</option>
                    <option value="WINDOW">Fenster</option>
                    <option value="DOOR">Tür</option>
                    <option value="INTERIOR_WALL">Innenwand</option>
                    <option value="EXTERIOR_WALL">Außenwand</option>
                    <option value="ROOF">Dach</option>
                    <option value="FLOOR_ASSEMBLY">Bodenaufbau</option>
                    <option value="LOAD_BEARING_STRUCTURE">Tragwerk</option>
                    <option value="INSULATION">Dämmstoff</option>
                    <option value="MEP_TECHNICAL">Technische Gebäudeausrüstung</option>
                    <option value="CUSTOM">Sonstiges Bauteil</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[#6E8276] mb-1">Hersteller (falls bekannt)</label>
                  <input
                    type="text"
                    value={compManufacturer}
                    onChange={(e) => setCompManufacturer(e.target.value)}
                    className="w-full px-3 py-2 border border-[#101714]/20 rounded-md"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[#6E8276] mb-1">Bereich</label>
                    <input
                      type="text"
                      value={compZone}
                      onChange={(e) => setCompZone(e.target.value)}
                      className="w-full px-3 py-2 border border-[#101714]/20 rounded-md"
                    />
                  </div>
                  <div>
                    <label className="block text-[#6E8276] mb-1">Geschoss</label>
                    <input
                      type="text"
                      value={compFloor}
                      onChange={(e) => setCompFloor(e.target.value)}
                      className="w-full px-3 py-2 border border-[#101714]/20 rounded-md"
                    />
                  </div>
                </div>
                <div className="sm:col-span-2 grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[#6E8276] mb-1">Länge (m)</label>
                    <input
                      type="number"
                      step="0.01"
                      value={compLength}
                      onChange={(e) => setCompLength(e.target.value)}
                      className="w-full px-3 py-2 border border-[#101714]/20 rounded-md font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[#6E8276] mb-1">Höhe (m)</label>
                    <input
                      type="number"
                      step="0.01"
                      value={compHeight}
                      onChange={(e) => setCompHeight(e.target.value)}
                      className="w-full px-3 py-2 border border-[#101714]/20 rounded-md font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[#6E8276] mb-1">Öffnungsfläche (m²)</label>
                    <input
                      type="number"
                      step="0.01"
                      value={compOpening}
                      onChange={(e) => setCompOpening(e.target.value)}
                      className="w-full px-3 py-2 border border-[#101714]/20 rounded-md font-mono"
                    />
                  </div>
                </div>
              </div>

              <label className="block text-xs">Messquelle / Dokument (Pflicht)<input value={measurementSource} onChange={e=>setMeasurementSource(e.target.value)} className="w-full border rounded p-2" placeholder="z. B. Aufmaß vor Ort, Datum"/></label>
              <label className="block text-xs">Manuell bestätigte Sichtbeobachtung (optional)<textarea value={confirmedNote} onChange={e=>setConfirmedNote(e.target.value)} className="w-full border rounded p-2" placeholder="Nur tatsächlich beobachtete Merkmale; keine Diagnose"/></label>
              <label className="flex gap-2 text-xs"><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/> Ich bestätige Bauteilzuordnung und manuelle Eingaben, nicht die KI-Materialhypothese oder technische Eignung.</label>
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <button
                  type="button"
                  onClick={confirmAndCreateProductTwin}
                  disabled={!confirmed||scanning||uploading}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-[#101714] text-white text-xs font-medium hover:bg-[#063D2F]"
                >
                  <Plus className="w-3.5 h-3.5 text-[#C6A45A]" />
                  <span>Bestätigen & im Product Twin speichern</span>
                </button>
                {compConfirmedMsg && <button type="button" onClick={()=>setActiveNav('renovation_cost')} className="bg-[#063D2F] text-white rounded px-3 py-2 text-xs">Prüfmaßnahmen &amp; Kosten öffnen</button>}
                {compConfirmedMsg && (
                  <button
                    type="button"
                    onClick={() => setActiveNav('product_twin')}
                    className="text-xs font-medium text-[#063D2F] underline"
                  >
                    Zum Product Twin wechseln →
                  </button>
                )}
              </div>

              {compConfirmedMsg && (
                <div className="p-3 rounded border border-[#063D2F]/30 bg-[#063D2F]/5 text-xs text-[#063D2F] flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{compConfirmedMsg}</span>
                </div>
              )}
            </div>
          </section>
        </div>
      )}

      {/* MODE 2: EXCEL / CSV IMPORT WIZARD */}
      {mode === 'EXCEL' && (
        <section className="bg-white border border-[#101714]/10 rounded-md p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#101714]/10 pb-3">
            <div>
              <h2 className="text-base font-semibold text-[#101714]">Excel- & CSV-Bauteilimport</h2>
              <p className="text-xs text-[#6E8276]">
                Workflow: Datei hochladen → Tabellenblatt wählen → Spalten zuordnen → Einheiten-, Fehler- & Dublettenprüfung → Bestätigen.
              </p>
            </div>
            <label className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-[#063D2F] text-white text-xs font-medium cursor-pointer hover:bg-[#101714]">
              <Upload className="w-3.5 h-3.5" />
              <span>Import gesperrt · Sicherheitsupdate erforderlich</span>
              <input type="file" accept=".xlsx,.xls,.csv" disabled onChange={handleExcelUpload} className="hidden" />
            </label>
          </div>

          {workbook && (
            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-[#6E8276] mb-1">Tabellenblatt</label>
                  <select
                    value={selectedSheet}
                    onChange={(e) => loadSheet(workbook, e.target.value)}
                    className="w-full px-3 py-2 border border-[#101714]/20 rounded-md bg-white"
                  >
                    {sheetNames.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[#6E8276] mb-1">Spalte: Bauteilname *</label>
                  <select
                    value={colMap.name}
                    onChange={(e) => setColMap({ ...colMap, name: e.target.value })}
                    className="w-full px-3 py-2 border border-[#101714]/20 rounded-md bg-white"
                  >
                    {sheetHeaders.map((h) => (
                      <option key={h} value={h}>
                        {h}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[#6E8276] mb-1">Spalte: Länge (m)</label>
                  <select
                    value={colMap.lengthM}
                    onChange={(e) => setColMap({ ...colMap, lengthM: e.target.value })}
                    className="w-full px-3 py-2 border border-[#101714]/20 rounded-md bg-white"
                  >
                    <option value="">(Standard 1 m)</option>
                    {sheetHeaders.map((h) => (
                      <option key={h} value={h}>
                        {h}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[#6E8276] mb-1">Spalte: Höhe (m)</label>
                  <select
                    value={colMap.heightM}
                    onChange={(e) => setColMap({ ...colMap, heightM: e.target.value })}
                    className="w-full px-3 py-2 border border-[#101714]/20 rounded-md bg-white"
                  >
                    <option value="">(Standard 1 m)</option>
                    {sheetHeaders.map((h) => (
                      <option key={h} value={h}>
                        {h}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="overflow-x-auto border border-[#101714]/10 rounded">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F7F5EF] border-b border-[#101714]/10 text-[#6E8276]">
                    <tr>
                      <th className="py-2 px-3">Zeile</th>
                      <th className="py-2 px-3">Bauteilname</th>
                      <th className="py-2 px-3 text-right">L × H (m)</th>
                      <th className="py-2 px-3 text-right">Öffnung (m²)</th>
                      <th className="py-2 px-3">Prüfstatus</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#101714]/10">
                    {validatedExcelRows.slice(0, 20).map((r) => (
                      <tr key={r.idx}>
                        <td className="py-2 px-3 font-mono">{r.idx + 1}</td>
                        <td className="py-2 px-3 font-medium">{r.rowName || '—'}</td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums">
                          {r.l} × {r.h}
                        </td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums">{r.op}</td>
                        <td className="py-2 px-3">
                          {r.isDuplicate ? (
                            <span className="text-[#9A5B13]">Dublette (übersprungen)</span>
                          ) : r.rowErrors.length > 0 ? (
                            <span className="text-[#B91C1C]">{r.rowErrors.join(', ')}</span>
                          ) : (
                            <span className="text-[#063D2F]">Gültig</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-[#6E8276]">
                  {validatedExcelRows.filter((r) => r.rowErrors.length === 0 && !r.isDuplicate).length} von{' '}
                  {validatedExcelRows.length} Zeilen importierbar
                </span>
                <button
                  type="button"
                  onClick={importValidatedExcel}
                  className="px-4 py-2 rounded-md bg-[#063D2F] text-white font-medium"
                >
                  Geprüfte Bauteile importieren
                </button>
              </div>
            </div>
          )}

          {excelImportMsg && (
            <div className="p-3 rounded border border-[#063D2F]/30 bg-[#063D2F]/5 text-xs text-[#063D2F]">
              {excelImportMsg}
            </div>
          )}
        </section>
      )}

      {/* MODE 3: DOCUMENT INTELLIGENCE */}
      {mode === 'DOCUMENT' && (
        <section className="bg-white border border-[#101714]/10 rounded-md p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#101714]/10 pb-3">
            <div>
              <h2 className="text-base font-semibold text-[#101714]">Dokumentenanalyse (Angebote, LV, EPDs, Prüfberichte)</h2>
              <p className="text-xs text-[#6E8276]">
                Extrahiert belegbare Kennwerte mit Dokument-/Seitenbezug; unleserliche Felder werden explizit gekennzeichnet.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <select
                value={docType}
                disabled={docLoading}
                onChange={(e) => setDocType(e.target.value as typeof docType)}
                className="px-3 py-2 text-xs border border-[#101714]/20 rounded-md bg-white"
              >
                <option value="DATASHEET">Technisches Datenblatt</option>
                <option value="EPD">Umweltproduktdeklaration (EPD)</option>
                <option value="OFFER">Angebot / Kostenvoranschlag</option>
                <option value="BOQ">Leistungsverzeichnis (LV)</option>
                <option value="TEST_REPORT">Prüfbericht / Gutachten</option>
              </select>
              <label className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-[#063D2F] text-white text-xs font-medium cursor-pointer hover:bg-[#101714]">
                <Upload className="w-3.5 h-3.5" />
                <span>PDF / Bild / TXT prüfen</span>
                <input
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg,.txt,.csv"
                  onChange={handleDocumentUpload}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          {docLoading && (
            <div className="text-xs text-[#6E8276] flex items-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Dokument wird mit Gemini analysiert…</span>
            </div>
          )}

          {docError && (
            <div className="p-3 rounded border border-[#B91C1C]/30 bg-[#FEF2F2] text-xs text-[#B91C1C]">
              {docError}
            </div>
          )}

          {docResult && (
            <div className="space-y-4 text-xs">
              <div className="p-3 rounded bg-[#F7F5EF] border border-[#101714]/10">
                <div className="font-semibold text-[#101714]">{docResult.fileName}</div>
                <TrustStatusLabel status="AI_HYPOTHESIS" />
                <p className="mt-1 text-[#6E8276]">KI-Extraktion, nicht mit dem Original abgeglichen. Auch CLEAR bezeichnet nur Lesbarkeit, keine Verifikation.</p>
                <p className="mt-1 text-[#101714]/85">{docResult.summary}</p>
              </div>
              <table className="w-full text-left border border-[#101714]/10">
                <thead className="bg-[#F7F5EF] border-b border-[#101714]/10 text-[#6E8276]">
                  <tr>
                    <th className="py-2 px-3">Feld</th>
                    <th className="py-2 px-3">Extrahierter Wert</th>
                    <th className="py-2 px-3">Einheit</th>
                    <th className="py-2 px-3">Seitenbezug</th>
                    <th className="py-2 px-3">Lesbarkeit</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#101714]/10">
                  {docResult.extractedItems.map((item, i) => (
                    <tr key={i}>
                      <td className="py-2 px-3 font-medium">{item.field}</td>
                      <td className="py-2 px-3 font-mono">{item.value}</td>
                      <td className="py-2 px-3 font-mono">{item.unit || '—'}</td>
                      <td className="py-2 px-3 font-mono">{item.pageRef || '—'}</td>
                      <td className="py-2 px-3 font-mono">{item.legibility}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {activeProject.documents.length > 0 && (
            <div className="pt-2 border-t border-[#101714]/10 space-y-2">
              <h3 className="text-xs font-semibold text-[#101714]">Dokumentierte Projektunterlagen</h3>
              <div className="divide-y divide-[#101714]/10 border border-[#101714]/10 rounded text-xs">
                {activeProject.documents.map((d) => (
                  <div key={d.id} className="p-3 flex items-center justify-between gap-4">
                    <div>
                      <div className="font-medium text-[#101714]">{d.title}</div>
                      <div className="text-[#6E8276]">{d.extractedSummary || d.fileName}</div>
                    </div>
                    <TrustStatusLabel status={d.status} />
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
};
