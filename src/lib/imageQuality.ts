// Experimental local image quality heuristic. Not a technical assessment of a component.
export type ImageQuality = {status:'OK'|'WARNING'|'UNREADABLE'|'NOT_APPLICABLE'; reasons:string[]; width?:number; height?:number; brightness?:number; sharpness?:number};
export function evaluateImagePixels(gray: ArrayLike<number>, w:number,h:number,originalWidth:number,originalHeight:number):ImageQuality {
  if(w<3||h<3||gray.length!==w*h)return {status:'UNREADABLE',reasons:['Bild konnte nicht ausgewertet werden.']};
  let sum=0,dark=0,light=0,lapSum=0,lapSq=0,n=0;
  for(let i=0;i<gray.length;i++){const v=gray[i];sum+=v;if(v<25)dark++;if(v>245)light++;}
  for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){const i=y*w+x;const lap=4*gray[i]-gray[i-1]-gray[i+1]-gray[i-w]-gray[i+w];lapSum+=lap;lapSq+=lap*lap;n++;}
  const brightness=sum/gray.length,sharpness=Math.max(0,lapSq/n-(lapSum/n)**2);
  const reasons:string[]=[];
  if(Math.min(originalWidth,originalHeight)<320)reasons.push('Geringe Auflösung – möglichst näher und mit höherer Auflösung aufnehmen.');
  if(brightness<45||dark/gray.length>0.85)reasons.push('Bild möglicherweise zu dunkel – Beleuchtung verbessern.');
  if(brightness>230||light/gray.length>0.85)reasons.push('Bild möglicherweise überbelichtet – Belichtung korrigieren.');
  if(sharpness<35)reasons.push('Geringe Kantenschärfe – möglicherweise unscharf oder strukturarm. Fokus prüfen und neues Foto aufnehmen.');
  return {status:reasons.length?'WARNING':'OK',reasons,width:originalWidth,height:originalHeight,brightness,sharpness};
}
export async function inspectImageQuality(dataUrl:string,mimeType:string):Promise<ImageQuality>{
  if(mimeType==='application/pdf')return {status:'NOT_APPLICABLE',reasons:[]};
  try{
    const img=new Image();img.src=dataUrl;await img.decode();
    const width=img.naturalWidth,height=img.naturalHeight;
    if(!width||!height)throw Error('Image size');
    const scale=Math.min(1,512/Math.max(width,height));
    const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(width*scale));canvas.height=Math.max(1,Math.round(height*scale));
    const ctx=canvas.getContext('2d',{willReadFrequently:true});if(!ctx)throw Error('Canvas');
    ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);
    const rgba=ctx.getImageData(0,0,canvas.width,canvas.height).data;
    const gray=new Float32Array(canvas.width*canvas.height);
    for(let i=0;i<gray.length;i++)gray[i]=0.2126*rgba[i*4]+0.7152*rgba[i*4+1]+0.0722*rgba[i*4+2];
    return evaluateImagePixels(gray,canvas.width,canvas.height,width,height);
  }catch{return {status:'UNREADABLE',reasons:['Bild konnte nicht dekodiert oder geprüft werden. Neues Foto wählen.']};}
}
