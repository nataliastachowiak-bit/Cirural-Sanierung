import {describe,it,expect,vi} from 'vitest';
import {CopilotContextSchema,confirmExternalAi} from './aiPrivacy';
describe('QA-09 AI privacy',()=>{
 it('requires explicit user confirmation',()=>{const reject=vi.fn(()=>false);expect(confirmExternalAi('Synthetic data',reject)).toBe(false);expect(reject).toHaveBeenCalledOnce();});
 it('names the external recipient and accepts a deliberate confirmation',()=>{const accept=vi.fn((_message:string)=>true);expect(confirmExternalAi('Synthetic data',accept)).toBe(true);expect(accept.mock.calls[0][0]).toContain('Google Gemini');});
 it('strips identifiers and nested unapproved context',()=>{const result=CopilotContextSchema.parse({isDemo:true,name:'PRIVATE',address:'PRIVATE',documents:['PRIVATE'],scenarios:[{strategy:'KEEP',technicalStatus:'PASSED',netEur:100,completeness:100,ghgKg:null,preservedKg:10,sourceNote:'PRIVATE'}]});expect(JSON.stringify(result)).not.toContain('PRIVATE');expect(result.scenarios?.[0].netEur).toBe(100);});
 it('rejects invalid numbers and oversized scenario lists',()=>{const row={strategy:'KEEP',technicalStatus:'PASSED',netEur:Infinity,completeness:100,ghgKg:null,preservedKg:10};expect(CopilotContextSchema.safeParse({scenarios:[row]}).success).toBe(false);expect(CopilotContextSchema.safeParse({scenarios:Array(13).fill({...row,netEur:1})}).success).toBe(false);});
});
