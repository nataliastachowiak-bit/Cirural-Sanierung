import React, {useEffect,useRef,useState} from 'react';

const hex=(bytes:Uint8Array)=>Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
const bytes=(s:string)=>Uint8Array.from(s.match(/../g)??[],x=>parseInt(x,16));
const random=(n:number)=>hex(crypto.getRandomValues(new Uint8Array(n)));
const hash=async(s:string)=>hex(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))));
const normalized=(s:string)=>s.normalize('NFKC').toLowerCase().replace(/ß/g,'ss').replace(/[^\p{L}\p{N}]/gu,'');
const countryAlias=(s:string)=>{const n=normalized(s);return ['polen','polska','poland','pl'].includes(n)?'pl':['deutschland','germany','de'].includes(n)?'de':n;};
const address=(parts:string[])=>JSON.stringify(parts.map((p,i)=>i===4?countryAlias(p):normalized(p)));
const proof=(token:string,parts:string[])=>hash(token+':'+address(parts));
const post=async(path:string,body:unknown)=>{
  const response=await fetch('/api/pilot/location-surprise/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),cache:'no-store'});
  if(response.status===503)throw Error('Privater Bildspeicher nicht verfügbar. Keine dauerhafte Speicherung bestätigt.');
  if(!response.ok)throw Error('Freigabe nicht verfügbar oder Eingabe stimmt nicht überein.');
  return response.json();
};
const toBase64=(data:Uint8Array)=>{let s='';for(let i=0;i<data.length;i+=8192)s+=String.fromCharCode(...data.subarray(i,i+8192));return btoa(s);};
const fromBase64=(s:string)=>Uint8Array.from(atob(s),x=>x.charCodeAt(0));
const codePattern=/^[a-f0-9]{64}$/;
function invitation(){const p=new URLSearchParams(location.hash.slice(1));const token=p.get('locationInvite')??'',key=p.get('key')??'';return codePattern.test(token)&&codePattern.test(key)?{token,key}:null;}

export function LocationSurprise({parts,analysisRequest=0}:{parts:string[];analysisRequest?:number}){
  const [invite]=useState(invitation);
  const [image,setImage]=useState('');
  const [status,setStatus]=useState('');
  const [busy,setBusy]=useState(false);
  const generation=useRef(0);
  const addressKey=address(parts);
  const lastRequest=useRef(0);
  useEffect(()=>{generation.current++;setImage('');setStatus('');setBusy(false);return()=>{generation.current++;};},[addressKey]);
  useEffect(()=>()=>{if(image)URL.revokeObjectURL(image);},[image]);
  const reveal=async()=>{
    if(!invite||!parts.every(p=>p.trim()))return;
    const g=++generation.current;setBusy(true);setImage('');setStatus('');
    try{
      const data=await post('reveal',{token:invite.token,proof:await proof(invite.token,parts)});
      const key=await crypto.subtle.importKey('raw',bytes(invite.key),{name:'AES-GCM'},false,['decrypt']);
      const clear=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes(data.iv)},key,fromBase64(data.cipher));
      if(g===generation.current)setImage(URL.createObjectURL(new Blob([clear],{type:'image/jpeg'})));
    }catch{if(g===generation.current)setStatus('Für diese Eingabe ist keine gültige persönliche Freigabe verfügbar.');}
    finally{if(g===generation.current)setBusy(false);}
  };
  useEffect(()=>{if(analysisRequest>0&&analysisRequest!==lastRequest.current){lastRequest.current=analysisRequest;void reveal();}},[analysisRequest]);
  if(!invite)return null;
  return <section className="rounded-lg border border-[#C6A45A] bg-[#F7F5EF] p-4 space-y-3">
    <h3 className="text-sm font-semibold text-[#063D2F]">Ein besonderer Ort. Ein persönlicher Bezug.</h3>
    <p className="text-xs">Private Standortüberraschung. Die Adresse wird hierfür nicht an GIS-Anbieter übertragen. Bitte nur die vereinbarte Adresse eingeben und hier bestätigen.</p>
    <button type="button" disabled={busy||!parts.every(p=>p.trim())} onClick={reveal} className="rounded bg-[#063D2F] text-white px-3 py-2 text-xs">Standortüberraschung öffnen</button>
    {status&&<p role="status" className="text-xs">{status}</p>}
    {image&&<img src={image} alt="Persönliches Standort-Referenzbild" className="mx-auto max-h-[440px] max-w-full rounded-lg border border-[#C6A45A] object-contain"/>}
  </section>;
}
export function hasLocationInvitation(){return invitation()!==null;}

export function LocationSurpriseLanding(){
 const [parts,setParts]=useState(['','','','','Deutschland']);
 const [request,setRequest]=useState(0);
 return <main className="min-h-screen bg-[#F7F5EF] text-[#101714] p-4 sm:p-8"><section className="mx-auto max-w-3xl space-y-5 rounded-xl border border-[#C6A45A] bg-white p-5 sm:p-8">
 <p className="text-xs tracking-widest font-semibold text-[#063D2F]">RESOURCELOOP AI · LOCATION INTELLIGENCE</p>
 <h1 className="text-2xl font-semibold">Gebäude- &amp; Standortdaten</h1>
 <p className="text-sm">Persönliche Standort-Demonstration · keine amtliche Standortanalyse, keine Speicherung der eingegebenen Adresse im Projekt und keine externe GIS-Abfrage.</p>
 <form onSubmit={e=>{e.preventDefault();setRequest(n=>n+1);}} className="grid gap-3 sm:grid-cols-2">
 {['Straße','Hausnummer','PLZ','Ort','Land'].map((label,i)=><label key={label} className="block text-sm">{label}<input required autoComplete="off" className="mt-1 block w-full rounded border p-2" value={parts[i]} onChange={e=>setParts(old=>old.map((v,j)=>j===i?e.target.value:v))}/></label>)}
 <button type="submit" className="self-end rounded bg-[#063D2F] px-4 py-3 text-white font-semibold">Gebäudeanalyse starten</button></form>
 <LocationSurprise parts={parts} analysisRequest={request}/>
 <a href="/" className="text-sm underline">Zur normalen Pilotübersicht</a>
 </section></main>;
}

export function LocationSurpriseSetup(){
  const [parts,setParts]=useState(['','','','','Deutschland']);
  const [alternate,setAlternate]=useState(['','','','','Deutschland']);
  const [secondFile,setSecondFile]=useState<File|null>(null);
  const [twoAddresses,setTwoAddresses]=useState(false);
  const [file,setFile]=useState<File|null>(null);
  const [consent,setConsent]=useState(false);
  const [busy,setBusy]=useState(false);
  const [status,setStatus]=useState('');
  const [link,setLink]=useState('');
  const [credential,setCredential]=useState<{token:string;revoke:string}|null>(null);
  const [storage,setStorage]=useState('CHECKING');
  const [revokeCode,setRevokeCode]=useState('');
  useEffect(()=>{let active=true;fetch('/api/pilot/location-surprise/storage',{cache:'no-store'}).then(r=>{if(!r.ok)throw Error('Storage unavailable');return r.json();}).then(data=>{if(active)setStorage(data.storage==='DURABLE_CONFIGURED'?'DURABLE_CONFIGURED':'TEMPORARY');}).catch(()=>{if(active)setStorage('UNAVAILABLE');});return()=>{active=false;};},[]);
  const create=async()=>{
    const missing:string[]=[];
    const fields=['Straße','Hausnummer','PLZ','Stadt','Land'];
    parts.forEach((v,i)=>{if(!v.trim())missing.push('Standort 1: '+fields[i]);});
    if(!file)missing.push('Standort 1: Referenzfoto');
    if(twoAddresses){alternate.forEach((v,i)=>{if(!v.trim())missing.push('Standort 2: '+fields[i]);});if(!secondFile)missing.push('Standort 2: Referenzfoto');if(parts.every(p=>p.trim())&&alternate.every(p=>p.trim())&&address(parts)===address(alternate))missing.push('Zwei unterschiedliche Adressen eingeben');}
    if(!consent)missing.push('Einwilligung zur privaten Bildfreigabe');
    if(missing.length){setStatus('Bitte ergänzen: '+missing.join(' · '));return;}
    if(!file)return;
    setBusy(true);setStatus('');
    let bitmap:ImageBitmap|undefined;
    try{
      if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>15*1024*1024)throw Error('Bitte JPG, PNG oder WebP bis 15 MB verwenden.');
      bitmap=await createImageBitmap(file);
      const canvas=document.createElement('canvas'),scale=Math.min(1,1200/Math.max(bitmap.width,bitmap.height));
      canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
      const ctx=canvas.getContext('2d');if(!ctx)throw Error('Bildverarbeitung nicht verfügbar');
      ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
      const blob=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('Bildfehler')),'image/jpeg',0.83));
      const token=random(32),revoke=random(32),keyHex=random(32),iv=random(12);
      const key=await crypto.subtle.importKey('raw',bytes(keyHex),{name:'AES-GCM'},false,['encrypt']);
      const cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv:bytes(iv)},key,await blob.arrayBuffer());
      let second;
      if(twoAddresses&&secondFile){
        if(!['image/jpeg','image/png','image/webp'].includes(secondFile.type)||secondFile.size>15*1024*1024)throw Error('Zweites Bild: JPG, PNG oder WebP bis 15 MB.');
        const bm=await createImageBitmap(secondFile);
        try{
          const c=document.createElement('canvas'),scale=Math.min(1,1200/Math.max(bm.width,bm.height));
          c.width=Math.max(1,Math.round(bm.width*scale));c.height=Math.max(1,Math.round(bm.height*scale));
          const context=c.getContext('2d');if(!context)throw Error('Bildverarbeitung nicht verfügbar');
          context.fillStyle='#fff';context.fillRect(0,0,c.width,c.height);context.drawImage(bm,0,0,c.width,c.height);
          const jpg=await new Promise<Blob>((resolve,reject)=>c.toBlob(b=>b?resolve(b):reject(Error('Bildfehler')),'image/jpeg',0.83));
          const iv2=random(12);
          const encrypted=await crypto.subtle.encrypt({name:'AES-GCM',iv:bytes(iv2)},key,await jpg.arrayBuffer());
          second={proof:await proof(token,alternate),iv:iv2,cipher:toBase64(new Uint8Array(encrypted))};
        }finally{bm.close();}
      }
      const receipt=await post('create',{tokenHash:await hash(token),revokeHash:await hash(revoke),proof:await proof(token,parts),iv,cipher:toBase64(new Uint8Array(cipher)),...(second?{alternate:second}:{})});
      setCredential({token,revoke});setLink(location.origin+'/#locationInvite='+token+'&key='+keyHex);setStatus(receipt.storage==='DURABLE'&&receipt.expires===null?'Freigabe dauerhaft gespeichert. Kein automatisches Ablaufdatum.':'Freigabe erstellt: maximal 24 Stunden, endet auch bei Serverneustart.');setFile(null);setSecondFile(null);
    }catch(e){setStatus(e instanceof Error?e.message:'Erstellung fehlgeschlagen.');}
    finally{bitmap?.close();setBusy(false);}
  };
  const revoke=async()=>{
    const [token,secret,...extra]=revokeCode.trim().split(':');
    const target=credential??(codePattern.test(token??'')&&codePattern.test(secret??'')&&!extra.length?{token,revoke:secret}:null);
    if(!target){setStatus('Bitte einen gültigen privaten Widerrufscode eingeben.');return;}
    setBusy(true);
    try{await post('revoke',target);setLink('');setCredential(null);setRevokeCode('');setStatus('Freigabe widerrufen. Bereits betrachtete oder kopierte Bilder können nicht zurückgerufen werden.');}
    catch{setStatus('Widerruf konnte nicht bestätigt werden.');}
    finally{setBusy(false);}
  };
  return <main className="min-h-screen bg-[#101714] text-[#F7F5EF] p-6"><section className="mx-auto max-w-xl space-y-4 rounded-lg border border-[#C6A45A] p-6">
    <h1 className="text-xl font-semibold text-[#C6A45A]">Private Standortüberraschung erstellen</h1>
    <p className="rounded border border-[#C6A45A] p-3 text-sm">{storage==="DURABLE_CONFIGURED"?"Dauerhafter Speicher konfiguriert – Speicherung wird erst nach erfolgreichem Upload bestätigt.":storage==="TEMPORARY"?"Temporärer Speicher: 24 Stunden oder bis Serverneustart.":storage==="CHECKING"?"Speicherstatus wird geprüft …":"Speicherstatus nicht verfügbar."}</p>
    <p className="text-sm">Separat vom IHK-Test. Foto wird vor der Übertragung im Browser verschlüsselt. Nur ausgewählte Empfänger mit Pilotpasswort, Einladungslink und passender Adresse können es öffnen. Keine private Adresse im normalen GIS analysieren.</p>
    {['Straße','Hausnummer','PLZ','Stadt','Land'].map((label,i)=><label key={label} className="block text-sm">{label}<input className="block w-full rounded border border-[#C6A45A] bg-white p-2 text-[#101714] placeholder:text-gray-500 focus:ring-2 focus:ring-[#C6A45A]" value={parts[i]} onChange={e=>setParts(old=>old.map((v,j)=>i===j?e.target.value:v))}/></label>)}
    <label className="block text-sm">Referenzfoto<input className="block w-full rounded border border-[#C6A45A] bg-white p-2 text-[#101714] file:mr-2 file:rounded file:border-0 file:bg-[#063D2F] file:px-3 file:py-2 file:text-white" type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>setFile(e.target.files?.[0]??null)}/></label>
    <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={twoAddresses} onChange={e=>setTwoAddresses(e.target.checked)}/>Zweiten Standort mit eigenem Bild ergänzen</label>
    {twoAddresses&&<fieldset className="space-y-2 border border-[#C6A45A] rounded p-3"><legend>Zweiter Referenzstandort</legend>{['Straße','Hausnummer','PLZ','Stadt','Land'].map((label,i)=><label key={label} className="block text-sm">{label}<input className="block w-full rounded border border-[#C6A45A] bg-white p-2 text-[#101714] placeholder:text-gray-500 focus:ring-2 focus:ring-[#C6A45A]" value={alternate[i]} onChange={e=>setAlternate(old=>old.map((v,j)=>i===j?e.target.value:v))}/></label>)}<label className="block text-sm">Zweites Referenzfoto<input className="block w-full rounded border border-[#C6A45A] bg-white p-2 text-[#101714] file:mr-2 file:rounded file:border-0 file:bg-[#063D2F] file:px-3 file:py-2 file:text-white" type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>setSecondFile(e.target.files?.[0]??null)}/></label></fieldset>}
    <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)}/>Ich möchte das Foto bewusst mit ausgewählten Personen teilen. Empfänger können Kopien anfertigen.</label>
    <button className="w-full bg-[#063D2F] text-white font-semibold border border-[#C6A45A] rounded p-3 disabled:opacity-50" type="button" disabled={busy||!!link} onClick={create}>{busy?"Bilder werden verschlüsselt …":"Privaten Freigabelink erstellen"}</button>
    {status&&<p role="status" aria-live="polite" className="rounded border border-[#C6A45A] bg-[#F7F5EF] text-[#101714] p-3">{status}</p>}
    {link&&<><textarea readOnly value={link} className="w-full text-[#101714] rounded p-2" aria-label="Privater Freigabelink"/><button onClick={()=>navigator.clipboard.writeText(link).catch(()=>setStatus('Bitte Link manuell kopieren.'))}>Link kopieren</button>{credential&&<><label className="block text-sm">Privater Widerrufscode<textarea readOnly value={credential.token+":"+credential.revoke} className="block w-full rounded bg-white p-2 text-[#101714]"/></label><button className="block underline" onClick={()=>navigator.clipboard.writeText(credential.token+":"+credential.revoke).catch(()=>setStatus("Bitte Widerrufscode manuell kopieren."))}>Widerrufscode kopieren</button></>}<button className="block underline" disabled={busy} onClick={revoke}>Freigabe widerrufen</button><p className="text-xs">Link nicht öffentlich teilen. Sichere den separaten Widerrufscode privat, damit du die Freigabe später wieder entfernen kannst.</p></>}
    {!credential&&<details className="border border-[#C6A45A] rounded p-3"><summary>Bestehende Freigabe widerrufen</summary><label className="block text-sm mt-2">Privater Widerrufscode<input type="password" autoComplete="off" value={revokeCode} onChange={e=>setRevokeCode(e.target.value)} className="block w-full rounded bg-white p-2 text-[#101714]"/></label><button type="button" className="mt-2 underline" disabled={busy} onClick={revoke}>Bestehende Freigabe widerrufen</button></details>}
  </section></main>;
}
