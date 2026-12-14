import { describe, expect, it } from 'vitest';
import { emptyGeometry, parseGeometryField, validateGeometryDraft, geometryConflict } from './geometryInput';
const complete = { lengthM: '2', heightM: '2', openingAreaM2: '0', quantityCount: '6' };
describe('Product Twin explicit geometry', () => {
  it('starts entirely empty and rejects unprovided dimensions', () => {
    expect(Object.values(emptyGeometry())).toEqual(['', '', '', '']);
    expect(validateGeometryDraft(emptyGeometry()).valid).toBe(false);
  });
  it('accepts explicitly entered zero openings and preserves the 24 m² reference', () => {
    const result = validateGeometryDraft(complete);
    expect(result).toEqual({valid: true, values: {lengthM: 2, heightM: 2, openingAreaM2: 0, quantityCount: 6}});
    if (result.valid) expect((result.values.lengthM * result.values.heightM - result.values.openingAreaM2) * result.values.quantityCount).toBe(24);
  });
  it.each(['', ' ', 'Infinity', '-1', 'NaN'])('rejects invalid opening %s without converting it to 0', raw => {
    expect(parseGeometryField('openingAreaM2', raw)).toBeNull();
  });
  it.each(['0', '-1', '1.5', 'Infinity'])('rejects invalid count %s', raw => {
    expect(parseGeometryField('quantityCount', raw)).toBeNull();
  });
  it('rejects zero length/height, impossible openings and missing opening', () => {
    expect(validateGeometryDraft({...complete, lengthM:'0'}).valid).toBe(false);
    expect(validateGeometryDraft({...complete, heightM:'0'}).valid).toBe(false);
    expect(validateGeometryDraft({...complete, openingAreaM2:'5'}).valid).toBe(false);
    expect(validateGeometryDraft({...complete, openingAreaM2:''}).valid).toBe(false);
  });
  it('respects documented gross area overrides', () => {
    expect(geometryConflict({lengthM:2,heightM:2,openingAreaM2:5,quantityCount:6}, 6)).toBeNull();
    expect(geometryConflict({lengthM:2,heightM:2,openingAreaM2:5,quantityCount:6})).not.toBeNull();
  });
});
