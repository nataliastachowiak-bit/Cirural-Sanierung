import type { ComponentCategory } from '../types/resourceloop';

// Suggest the category of the photographed primary component, not adjacent objects.
// Ambiguous or conflicting descriptions require manual selection.
function primaryCategory(value: string): ComponentCategory {
  const subject = value.toLowerCase().trim().split(/\s+(?:mit|with|in|an|neben|near|alongside)\s+/)[0];
  if (/außenwandverkleidung|aussenwandverkleidung|exterior wall cladding|external wall cladding|fassadenverkleidung|facade cladding|façade cladding/.test(subject)) return 'FACADE_ELEMENT';
  if (/^(?:.*\b)?(?:innenwand|trennwand|interior wall|partition)(?:\b|$)/.test(subject)) return 'INTERIOR_WALL';
  // A window connection is not a window as primary component.
  if (/fensteranbindung|fensteranschluss|window connection|window junction/.test(subject) && /verkleidung|cladding|panel/.test(subject)) return 'CUSTOM';
  if (/^(?:.*\b)?(?:fenster|window|fensterelement|fensterrahmen|window frame)(?:\b|$)/.test(subject)) return 'WINDOW';
  if (/^(?:.*\b)?(?:tür|türelement|door)(?:\b|$)/.test(subject)) return 'DOOR';
  if (/fassad|facade|façade|curtain wall/.test(subject)) return 'FACADE_ELEMENT';
  if (/außenwand|aussenwand|exterior wall|external wall/.test(subject)) return 'EXTERIOR_WALL';
  return 'CUSTOM';
}

export function suggestScannerCategory(componentType?: string, componentClass?: string): ComponentCategory {
  const type = primaryCategory(componentType || '');
  const cls = primaryCategory(componentClass || '');
  if (type !== 'CUSTOM' && cls !== 'CUSTOM' && type !== cls) return 'CUSTOM';
  return type !== 'CUSTOM' ? type : cls;
}
