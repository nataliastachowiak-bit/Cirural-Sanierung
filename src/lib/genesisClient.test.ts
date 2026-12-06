import {describe,it,expect,vi} from 'vitest';
import {fetchConstructionIndexTable,GENESIS_TABLE} from './genesisClient';
const signature=new Uint8Array([80,75,3,4,0,0]);
describe('QA-06 GENESIS transport (mocked)',()=>{
 it('does not request without credentials',async()=>{const f=vi.fn();expect((await fetchConstructionIndexTable(undefined,f)).status).toBe('UNKNOWN');expect(f).not.toHaveBeenCalled();});
 it('uses fixed table, POST and server token',async()=>{const f=vi.fn(async()=>new Response(signature));const result=await fetchConstructionIndexTable('synthetic-token',f);expect(result.status).toBe('DOWNLOADED');const calls=f.mock.calls as unknown as [string,RequestInit][];const [url,options]=calls[0];expect(url).toBe('https://genesis.destatis.de/genesisWS/rest/2020/data/tablefile');expect(options.method).toBe('POST');expect(new URLSearchParams(options.body as URLSearchParams).get('name')).toBe(GENESIS_TABLE);expect(options.redirect).toBe('error');expect((options.headers as Record<string,string>).username).toBe('synthetic-token');});
 it('rejects HTTP failure',async()=>expect((await fetchConstructionIndexTable('test',async()=>new Response('',{status:403}))).status).toBe('UNKNOWN'));
 it('rejects unexpected provider response',async()=>expect((await fetchConstructionIndexTable('test',async()=>new Response('{"error":"invalid"}'))).status).toBe('UNKNOWN'));
 it('rejects oversized downloads',async()=>expect((await fetchConstructionIndexTable('test',async()=>new Response(new Uint8Array(5000001)))).status).toBe('UNKNOWN'));
 it('does not expose provider errors or credentials',async()=>{const result=await fetchConstructionIndexTable('secret',async()=>{throw Error('secret')});expect(result.status).toBe('UNKNOWN');expect(JSON.stringify(result)).not.toContain('secret');});
});
