import {z} from 'zod';
const finite=z.number().finite().nullable();
export const CopilotContextSchema=z.object({
 isDemo:z.boolean().optional(),
 constructionYear:z.number().int().nullable().optional(),
 componentCategory:z.string().max(100).optional(),
 scenarios:z.array(z.object({strategy:z.string().max(60),technicalStatus:z.string().max(60),netEur:finite,completeness:z.number().min(0).max(100),ghgKg:finite,preservedKg:finite})).max(12).optional()
});
export function confirmExternalAi(description:string,confirm:(message:string)=>boolean=message=>window.confirm(message)){
 return confirm('Externe KI: Google Gemini. '+description+' Bitte personenbezogene und vertrauliche Angaben, Bildmetadaten und Dokumentinhalte vorab prüfen und entfernen. Die Verarbeitung erfolgt außerhalb von ResourceLoop AI. Jetzt einmalig übermitteln?');
}
