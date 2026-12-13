import { describe, expect, it } from 'vitest';
import { localPhotoScope } from './localPhotoScope';
import { createPilotSeed } from '../data/pilotSeed';

describe('GeoPhoto local storage scope', () => {
  it('isolates actual synthetic pilot X and Y even with reused IDs', () => {
    const x = createPilotSeed('X').projects[0];
    const y = createPilotSeed('Y').projects[0];
    expect(localPhotoScope(x, x.buildings[0])).not.toBe(localPhotoScope(y, y.buildings[0]));
  });
  it('isolates distinct projects and buildings', () => {
    const p = {id:'p1'}, b = {id:'b1'};
    expect(localPhotoScope(p,b)).not.toBe(localPhotoScope({id:'p2'},b));
    expect(localPhotoScope(p,b)).not.toBe(localPhotoScope(p,{id:'b2'}));
  });
  it('is stable for the same case after reload and excludes ambiguous legacy keys', () => {
    const a = createPilotSeed('X').projects[0], b = createPilotSeed('X').projects[0];
    expect(localPhotoScope(a,a.buildings[0])).toBe(localPhotoScope(b,b.buildings[0]));
    expect(localPhotoScope(a,a.buildings[0])).not.toBe(JSON.stringify([a.id,a.buildings[0].id]));
  });
});
