import {describe,it,expect} from 'vitest';
import {RISK_SOURCES,siteKey,eligibleSource,riskStatus,validEvidence,riskCostRows,appendRiskCosts,type SiteEvidence} from './siteRisk';
import type {GeoLocation} from '../types/resourceloop';
import {estimateRows} from './renovation';
const l:GeoLocation={street:'Teststraße',houseNumber:'12',postalCode:'33602',city:'Bielefeld',country:'Deutschland',stateRegion:'Nordrhein-Westfalen',latitude:52,longitude:8,geocodingStatus:'MANUAL'};
const e:SiteEvidence={key:'flood',site:siteKey(l),finding:'HINT',source:'TEST fixture',date:'2026-01-01',scope:'Test HQ100',note:'Test only',savedAt:'2026-01-01T00:00:00Z'};
describe('site risk safeguards',()=>{
 it('exposes official WMS and manual sources',()=>{expect(RISK_SOURCES.rain.url).toContain('sgx.geodatenzentrum.de');expect(RISK_SOURCES.contamination.mode).toBe('MANUAL');});
 it('requires confirmed coordinates and region for NRW services',()=>{expect(eligibleSource('flood',l)).toBe(true);expect(eligibleSource('flood',{...l,stateRegion:'Berlin'})).toBe(false);expect(eligibleSource('weather',{...l,latitude:null})).toBe(false);});
 it('does not infer risk class from missing evidence',()=>{expect(riskStatus(undefined,l)).toBe('UNKNOWN');expect(riskStatus({...e,source:''},l)).toBe('UNKNOWN');});
 it('isolates evidence by site and preserves bounded no-indication label',()=>{expect(riskStatus(e,l)).toBe('HINT');expect(riskStatus(e,{...l,houseNumber:'13'})).toBe('UNKNOWN');expect(riskStatus({...e,finding:'NO_INDICATION'},l)).toBe('NO_INDICATION');});
 it('rejects invalid and future evidence dates',()=>{expect(validEvidence({...e,date:'2026-02-31'})).toBe(false);expect(validEvidence({...e,date:'2099-01-01'})).toBe(false);});
 it('creates unknown price and quantity and avoids duplicate imports',()=>{const rows=riskCostRows('ground');expect(rows[0].price).toBe('');expect(rows[0].quantity).toBe('');expect(estimateRows(rows).totalNetEur).toBeNull();expect(appendRiskCosts(rows,'ground')).toHaveLength(rows.length);});
});
