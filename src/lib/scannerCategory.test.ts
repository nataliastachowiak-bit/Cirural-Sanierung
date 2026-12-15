import {describe,it,expect} from 'vitest';
import {suggestScannerCategory} from './scannerCategory';

describe('Scanner primary component suggestion',()=>{
  it('classifies the reproduced facade with adjacent windows as facade',()=>{
    expect(suggestScannerCategory('Flächenverkleidung mit Fensteranbindung','Außenwandverkleidung')).toBe('FACADE_ELEMENT');
  });
  it('recognises a facade without making a material claim',()=>{
    expect(suggestScannerCategory('Aluminium-Fassadenelement','Fassadenverkleidung')).toBe('FACADE_ELEMENT');
  });
  it('retains a window as primary component when the facade is context',()=>{
    expect(suggestScannerCategory('Beschädigtes Fenster in Fassade','Fenster')).toBe('WINDOW');
  });
  it('recognises an interior wall',()=>{
    expect(suggestScannerCategory('Innenwand mit Rissen','Innenwand')).toBe('INTERIOR_WALL');
  });
  it('retains the actual exterior wall category',()=>{
    expect(suggestScannerCategory('Außenwand mit Rissen','Außenwand')).toBe('EXTERIOR_WALL');
  });
  it('recognises doors',()=>{
    expect(suggestScannerCategory('Beschädigte Tür','Tür')).toBe('DOOR');
  });
  it('requires manual selection for conflicting component labels',()=>{
    expect(suggestScannerCategory('Fenster','Fassadenverkleidung')).toBe('CUSTOM');
  });
  it('requires manual selection for unspecific panel or missing labels',()=>{
    expect(suggestScannerCategory('Flächenverkleidung mit Fensteranbindung','')).toBe('CUSTOM');
    expect(suggestScannerCategory()).toBe('CUSTOM');
  });
  it('recognises English facade cladding despite a window connection',()=>{
    expect(suggestScannerCategory('Exterior wall cladding with window connection','Exterior wall cladding')).toBe('FACADE_ELEMENT');
  });
});
