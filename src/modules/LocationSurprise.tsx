import React, {useEffect,useRef,useState} from 'react';

const hex=(bytes:Uint8Array)=>Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
const bytes=(s:string)=>Uint8Array.from(s.match(/../g)??[],x=>parseInt(x,16));
const random=(n:number)=>hex(crypto.getRandomValues(new Uint8Array(n)));
const hash=async(s:string)=>hex(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))));
const normalized=(s:string)=>s.normalize('NFKC').toLowerCase().replace(/ß/g,'ss').replace(/[^\p{L}\p{N}]/gu,'');
const address=(parts:string[])=>JSON.stringify(parts.map(normalized));
const proof=(token:string,parts:string[])=>hash(token+':'+address(parts));
const post=async(path:string,body:unknown)=>{
  const response=await fetch('/api/pilot/location-surprise/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),cache:'no-store'});
  if(!response.ok)throw Error('Freigabe nicht verfügbar oder Eingabe stimmt nicht überein.');
  return response.json();
};
const toBase64=(data:Uint8Array)=>{let s='';for(let i=0;i<data.length;i+=8192)s+=String.fromCharCode(...data.subarray(i,i+8192));return btoa(s);};
const fromBase64=(s:string)=>Uint8Array.from(atob(s),x=>x.charCodeAt(0));
const codePattern=/^[a-f0-9]{64}$/;
function invitation(){const p=new URLSearchParams(location.hash.slice(1));const token=p.get('locationInvite')??'',key=p.get('key')??'';return codePattern.test(token)&&codePattern.test(key)?{token,key}:null;}

export function LocationSurprise({parts}:{parts:string[]}){
  const [invite]=useState(invitation);
  const [image,setImage]=useState('');
  const [status,setStatus]=useState('');
  const [busy,setBusy]=useState(false);
  const generation=useRef(0);
  const addressKey=address(parts);
  useEffect(()=>{generation.current++;setImage('');setStatus('');return()=>{generation.current++;};},[addressKey]);
  useEffect(()=>()=>{if(image)URL.revokeObjectURL(image);},[image]);
  if(!invite)return null;
  const reveal=async()=>{
    const g=++generation.current;setBusy(true);setImage('');setStatus('');
    try{
      const data=await post('reveal',{token:invite.token,proof:await proof(invite.token,parts)});
      const key=await crypto.subtle.importKey('raw',bytes(invite.key),{name:'AES-GCM'},false,['decrypt']);
      const clear=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes(data.iv)},key,fromBase64(data.cipher));
      if(g===generation.current)setImage(URL.createObjectURL(new Blob([clear],{type:'image/jpeg'})));
    }catch{if(g===generation.current)setStatus('Für diese Eingabe ist keine gültige persönliche Freigabe verfügbar.');}
    finally{setBusy(false);}
  };
  return <section className="rounded-lg border border-[#C6A45A] bg-[#F7F5EF] p-4 space-y-3">
    <h3 className="text-sm font-semibold text-[#063D2F]">Ein besonderer Ort. Ein persönlicher Bezug.</h3>
    <p className="text-xs">Private Standortüberraschung. Die Adresse wird hierfür nicht an GIS-Anbieter übertragen. Bitte nur die vereinbarte Adresse eingeben und hier bestätigen.</p>
    <button type="button" disabled={busy||!parts.every(p=>p.trim())} onClick={reveal} className="rounded bg-[#063D2F] text-white px-3 py-2 text-xs">Standortüberraschung öffnen</button>
    {status&&<p role="status" className="text-xs">{status}</p>}
    {image&&<img src={image} alt="Persönliches Standort-Referenzbild" className="mx-auto max-h-[440px] max-w-full rounded-lg border border-[#C6A45A] object-contain"/>}
  </section>;
}
export function hasLocationInvitation(){return invitation()!==null;}

export function LocationSurpriseSetup(){
  const [parts,setParts]=useState(['','','','']);
  const [file,setFile]=useState<File|null>(null);
  const [consent,setConsent]=useState(false);
  const [busy,setBusy]=useState(false);
  const [status,setStatus]=useState('');
  const [link,setLink]=useState('');
  const [credential,setCredential]=useState<{token:string;revoke:string}|null>(null);
  const create=async()=>{
    if(!file||!consent||!parts.every(p=>p.trim()))return;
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
      await post('create',{tokenHash:await hash(token),revokeHash:await hash(revoke),proof:await proof(token,[...parts,'Deutschland']),iv,cipher:toBase64(new Uint8Array(cipher))});
      setCredential({token,revoke});setLink(location.origin+'/#locationInvite='+token+'&key='+keyHex);setStatus('Freigabe erstellt: maximal 24 Stunden, endet auch bei Serverneustart.');setFile(null);
    }catch(e){setStatus(e instanceof Error?e.message:'Erstellung fehlgeschlagen.');}
    finally{bitmap?.close();setBusy(false);}
  };
  const revoke=async()=>{if(!credential)return;try{await post('revoke',credential);setLink('');setCredential(null);setStatus('Freigabe widerrufen. Bereits betrachtete oder kopierte Bilder können nicht zurückgerufen werden.');}catch{setStatus('Widerruf konnte nicht bestätigt werden.');}};
  return <main className="min-h-screen bg-[#101714] text-[#F7F5EF] p-6"><section className="mx-auto max-w-xl space-y-4 rounded-lg border border-[#C6A45A] p-6">
    <h1 className="text-xl font-semibold text-[#C6A45A]">Private Standortüberraschung erstellen</h1>
    <p className="text-sm">Separat vom IHK-Test. Foto wird vor der Übertragung im Browser verschlüsselt. Nur ausgewählte Empfänger mit Pilotpasswort, Einladungslink und passender Adresse können es öffnen. Keine private Adresse im normalen GIS analysieren.</p>
    {['Straße','Hausnummer','PLZ','Stadt'].map((label,i)=><label key={label} className="block text-sm">{label}<input className="block w-full rounded p-2 text-[#101714]" value={parts[i]} onChange={e=>setParts(old=>old.map((v,j)=>i===j?e.target.value:v))}/></label>)}
    <label className="block text-sm">Referenzfoto<input className="block" type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>setFile(e.target.files?.[0]??null)}/></label>
    <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)}/>Ich möchte das Foto bewusst mit ausgewählten Personen teilen. Empfänger können Kopien anfertigen.</label>
    <button className="bg-[#063D2F] border border-[#C6A45A] rounded p-2" disabled={busy||!!link||!consent||!file||!parts.every(p=>p.trim())} onClick={create}>Privaten Freigabelink erstellen</button>
    {status&&<p role="status">{status}</p>}
    {link&&<><textarea readOnly value={link} className="w-full text-[#101714] rounded p-2" aria-label="Privater Freigabelink"/><button onClick={()=>navigator.clipboard.writeText(link).catch(()=>setStatus('Bitte Link manuell kopieren.'))}>Link kopieren</button><button className="block underline" onClick={revoke}>Freigabe widerrufen</button><p className="text-xs">Diesen Tab für den Widerruf offen lassen. Link nicht öffentlich teilen.</p></>}
  </section></main>;
}
