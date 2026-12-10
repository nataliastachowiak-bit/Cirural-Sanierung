export const geometryFields = [
  { key: 'lengthM', label: 'Länge (m)', step: 'any' },
  { key: 'heightM', label: 'Höhe (m)', step: 'any' },
  { key: 'openingAreaM2', label: 'Öffnungsfläche (m²)', step: 'any' },
  { key: 'quantityCount', label: 'Anzahl', step: '1' },
] as const;
export type GeometryField = typeof geometryFields[number]['key'];
export type GeometryDraft = Record<GeometryField, string>;
export type GeometryValues = Record<GeometryField, number>;
export const emptyGeometry = (): GeometryDraft => ({
  lengthM: '', heightM: '', openingAreaM2: '', quantityCount: '',
});
export function parseGeometryField(key: GeometryField, raw: string): number | null {
  if (raw.trim() === '') return null;
  const n = Number(raw);
  if (!Number.isFinite(n)) return null;
  if (key === 'quantityCount') return Number.isSafeInteger(n) && n > 0 ? n : null;
  if (key === 'openingAreaM2') return n >= 0 ? n : null;
  return n > 0 ? n : null;
}
export function geometryConflict(values: GeometryValues, grossOverride?: number): string | null {
  const gross = grossOverride === undefined ? values.lengthM * values.heightM : grossOverride;
  if (!Number.isFinite(gross) || !Number.isFinite(gross * values.quantityCount * 10000)) return 'Geometrie überschreitet die Berechnungsgrenze.';
  if (values.openingAreaM2 > gross) return 'Öffnungsfläche darf die Bruttofläche je Bauteil nicht überschreiten.';
  return null;
}
export function validateGeometryDraft(draft: GeometryDraft):
  { valid: true; values: GeometryValues } | { valid: false; error: string } {
  const values = {} as GeometryValues;
  for (const {key, label} of geometryFields) {
    const n = parseGeometryField(key, draft[key]);
    if (n === null) return { valid: false, error: label + ': bitte einen gültigen Wert eingeben. Nur die Öffnungsfläche darf ausdrücklich 0 sein; Anzahl muss ganzzahlig sein.' };
    values[key] = n;
  }
  const conflict = geometryConflict(values);
  return conflict ? { valid: false, error: conflict } : { valid: true, values };
}
