import {describe,it,expect,vi,beforeEach} from 'vitest';
const {query,end}=vi.hoisted(()=>({query:vi.fn(),end:vi.fn()}));
vi.mock('pg',()=>({Pool:class {query=query;end=end;on(){} }}));
import {validationRoleReadiness} from './validationRoleReadiness';
const writer={role:'resourceloop_validation_writer',restricted:true,read_ok:true,insert_ok:true,delete_ok:false,classify_ok:false,modify_ok:false,source_modify:false,id_modify:false,time_modify:false};
describe('validation role readiness',()=>{
 beforeEach(()=>{vi.resetAllMocks();end.mockResolvedValue(undefined);});
 it('checks writer and reviewer without modifying data',async()=>{
  vi.stubEnv('RESOURCELOOP_VALIDATION_DATABASE_URL','postgresql://test');
  vi.stubEnv('RESOURCELOOP_VALIDATION_REVIEW_DATABASE_URL','postgresql://test');
  query.mockResolvedValueOnce({rows:[writer]}).mockResolvedValueOnce({rows:[]});
  expect(await validationRoleReadiness('writer')).toBe('PASS');
  query.mockResolvedValueOnce({rows:[{...writer,role:'resourceloop_validation_review',insert_ok:false,classify_ok:true}]}).mockResolvedValueOnce({rows:[]});
  expect(await validationRoleReadiness('review')).toBe('PASS');
  expect(query.mock.calls.every(c=>String(c[0]).startsWith('SELECT'))).toBe(true);
  vi.unstubAllEnvs();
 });
 it('rejects owner and excessive permissions',async()=>{
  vi.stubEnv('RESOURCELOOP_VALIDATION_DATABASE_URL','postgresql://test');
  query.mockResolvedValueOnce({rows:[{...writer,role:'neondb_owner'}]}).mockResolvedValueOnce({rows:[{...writer,delete_ok:true}]});
  expect(await validationRoleReadiness('writer')).toBe('ROLE_MISMATCH');
  expect(await validationRoleReadiness('writer')).toBe('PRIVILEGE_MISMATCH');
  vi.unstubAllEnvs();
 });
 it('reports absent or failed connection without returning secrets',async()=>{
  vi.stubEnv('RESOURCELOOP_VALIDATION_DATABASE_URL','');
  expect(await validationRoleReadiness('writer')).toBe('NOT_CONFIGURED');
  vi.stubEnv('RESOURCELOOP_VALIDATION_DATABASE_URL','postgresql://test');
  query.mockRejectedValueOnce(new Error('secret'));
  expect(await validationRoleReadiness('writer')).toBe('UNAVAILABLE');
  vi.unstubAllEnvs();
 });
});
