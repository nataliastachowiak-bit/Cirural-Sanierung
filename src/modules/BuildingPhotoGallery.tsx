import React, { useEffect, useRef, useState } from 'react';
import { Camera, Trash2 } from 'lucide-react';

type Photo = { id: string; caption: string; blob: Blob; created: string };
export type PhotoSummary = { scope: string; count: number };
const MAX_PHOTOS = 12;
const MAX_INPUT_BYTES = 10 * 1024 * 1024;

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('resourceloop-private-building-photos-v1', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('photos');
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject(new Error('Fotospeicher blockiert.'));
  });
}
async function readPhotos(scope: string): Promise<Photo[]> {
  const db = await openDb();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction('photos', 'readonly');
      const req = tx.objectStore('photos').get(scope);
      req.onsuccess = () => resolve((req.result as Photo[] | undefined) ?? []);
      req.onerror = () => reject(req.error);
      tx.onabort = () => reject(tx.error);
    });
  } finally { db.close(); }
}
async function writePhotos(scope: string, photos: Photo[]): Promise<void> {
  const db = await openDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('photos', 'readwrite');
      if (photos.length) tx.objectStore('photos').put(photos, scope);
      else tx.objectStore('photos').delete(scope);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  } finally { db.close(); }
}
async function preparePhoto(file: File): Promise<Blob> {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > MAX_INPUT_BYTES) throw new Error('Nur JPG, PNG oder WebP bis 10 MB.');
  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Bildverarbeitung nicht verfügbar.');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return await new Promise((resolve, reject) => canvas.toBlob(b => b ? resolve(b) : reject(new Error('Bildverarbeitung fehlgeschlagen.')), 'image/jpeg', 0.85));
  } finally { bitmap.close(); }
}
function PhotoImage({ photo }: { photo: Photo }) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    const value = URL.createObjectURL(photo.blob);
    setUrl(value);
    return () => URL.revokeObjectURL(value);
  }, [photo.blob]);
  return url ? <img src={url} alt={photo.caption} className="w-full max-h-[450px] rounded-lg object-contain bg-[#F7F5EF]" /> : null;
}

export function BuildingPhotoGallery({ scope, addressLabel, editable, canDelete = editable, onSummary }: {
  scope: string; addressLabel: string; editable: boolean; canDelete?: boolean; onSummary?: (summary: PhotoSummary) => void;
}) {
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [selected, setSelected] = useState('');
  const [caption, setCaption] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [consent, setConsent] = useState(false);
  const [status, setStatus] = useState('');
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let alive = true;
    readPhotos(scope).then(items => {
      if (!alive) return;
      setPhotos(items); setSelected(items[0]?.id ?? ''); setReady(true);
      onSummary?.({ scope, count: items.length });
    }).catch(() => { if (alive) setStatus('Lokaler Fotospeicher nicht verfügbar.'); });
    return () => { alive = false; };
  }, [scope, onSummary]);

  async function save() {
    if (!editable || !ready || !file || !consent || busy || photos.length >= MAX_PHOTOS) return;
    setBusy(true); setStatus('');
    try {
      const blob = await preparePhoto(file);
      const photo = { id: crypto.randomUUID(), caption: caption.trim() || 'Standortfoto', blob, created: new Date().toISOString() };
      const next = [...photos, photo];
      await writePhotos(scope, next);
      setPhotos(next); setSelected(photo.id); onSummary?.({ scope, count: next.length });
      setFile(null); setCaption(''); setConsent(false); if (fileInput.current) fileInput.current.value = '';
      setStatus('Foto lokal dem gespeicherten Standort zugeordnet.');
    } catch (e) { setStatus(e instanceof Error ? e.message : 'Speichern fehlgeschlagen.'); }
    finally { setBusy(false); }
  }
  async function remove(id: string) {
    if (!canDelete || busy || !ready || !photos.some(p => p.id === id) || !window.confirm('Dieses lokale Foto löschen?')) return;
    setBusy(true); setStatus('');
    try {
      const next = photos.filter(p => p.id !== id);
      await writePhotos(scope, next);
      setPhotos(next); if (selected === id) setSelected(next[0]?.id ?? '');
      onSummary?.({ scope, count: next.length }); setStatus('Foto aus dem lokalen Speicher entfernt.');
    } catch { setStatus('Löschen fehlgeschlagen.'); }
    finally { setBusy(false); }
  }
  function download(photo: Photo) {
    const url = URL.createObjectURL(photo.blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'GeoPhoto_' + photo.id + '.jpg';
    a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  const current = photos.find(p => p.id === selected);
  return <section id="building-photo-gallery" className="rounded-lg border border-[#C6A45A] bg-white p-5 space-y-4">
    <div className="flex items-center gap-2"><Camera className="h-5 w-5 text-[#C6A45A]"/><h2 className="font-semibold text-[#063D2F]">GeoPhoto Intelligence · Gebäudefotos</h2></div>
    <p className="text-sm break-words">{addressLabel}</p>
    <p className="text-xs text-[#6E8276]">Lokal auf diesem Gerät gespeichert – keine Cloud, keine Links, kein zusätzlicher Login. Automatische Zuordnung zum ausgewählten Projekt und Gebäude. Nur Testfotos verwenden. Browserdaten können gelöscht werden; kein GPS-Nachweis und keine geräteübergreifende Synchronisierung.</p>
    {!editable && <p className="text-xs">Zum Hinzufügen neuer Fotos bitte die vollständige Adresse übernehmen. Bereits gespeicherte Fotos können weiterhin exportiert und, sofern erlaubt, gelöscht werden.</p>}
    {current && <div className="space-y-2"><PhotoImage photo={current}/><div className="flex justify-between gap-2"><span className="text-sm break-all">{current.caption}</span><button type="button" className="text-xs underline" onClick={()=>download(current)}>JPG exportieren</button><button type="button" disabled={!canDelete||busy||!ready} onClick={() => void remove(current.id)} aria-label="Foto löschen" className="text-[#063D2F] disabled:opacity-50"><Trash2 className="h-4 w-4"/></button></div></div>}
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">{photos.map(p => <button key={p.id} type="button" onClick={() => setSelected(p.id)} className={'rounded border p-1 text-xs break-all '+(p.id===selected?'border-[#C6A45A]':'border-[#101714]/15')}><PhotoImage photo={p}/>{p.caption}</button>)}</div>
    <fieldset disabled={!editable || !ready || busy || photos.length >= MAX_PHOTOS} className="space-y-2 disabled:opacity-60">
      <legend className="text-sm font-semibold">Foto hinzufügen ({photos.length}/{MAX_PHOTOS})</legend>
      <input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>setFile(e.target.files?.[0]??null)} className="block w-full text-sm"/>
      <input aria-label="Fotobeschreibung" placeholder="z. B. Nordfassade" maxLength={100} value={caption} onChange={e=>setCaption(e.target.value)} className="w-full rounded border p-2 text-sm"/>
      <label className="flex gap-2 items-start text-xs"><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)}/>Ich darf dieses Bild lokal speichern.</label>
      <button type="button" disabled={!file||!consent||busy} onClick={()=>void save()} className="rounded bg-[#063D2F] text-white px-4 py-2 text-sm disabled:opacity-50">{busy?'Verarbeitung …':'Foto speichern'}</button>
    </fieldset>
    {status && <p role="status" className="text-xs">{status}</p>}
  </section>;
}
