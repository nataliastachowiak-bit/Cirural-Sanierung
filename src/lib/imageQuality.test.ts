import {describe,it,expect} from 'vitest';
import {evaluateImagePixels} from './imageQuality';
describe('Local image quality gate',()=>{
 const w=32,h=32;
 const pattern=Float32Array.from({length:w*h},(_,i)=>((i%w+Math.floor(i/w))%2?70:180));
 it('accepts a high contrast sharp synthetic pattern',()=>expect(evaluateImagePixels(pattern,w,h,1024,768).status).toBe('OK'));
 it('warns on smooth low contrast image',()=>expect(evaluateImagePixels(new Float32Array(w*h).fill(128),w,h,1024,768).reasons.join(' ')).toContain('Kantenschärfe'));
 it('warns on darkness',()=>expect(evaluateImagePixels(new Float32Array(w*h).fill(10),w,h,1024,768).reasons.join(' ')).toContain('dunkel'));
 it('warns on overexposure',()=>expect(evaluateImagePixels(new Float32Array(w*h).fill(250),w,h,1024,768).reasons.join(' ')).toContain('überbelichtet'));
 it('warns on small original dimensions',()=>expect(evaluateImagePixels(pattern,w,h,200,200).reasons.join(' ')).toContain('Auflösung'));
 it('rejects invalid pixel arrays',()=>expect(evaluateImagePixels([],w,h,1024,768).status).toBe('UNREADABLE'));
});
