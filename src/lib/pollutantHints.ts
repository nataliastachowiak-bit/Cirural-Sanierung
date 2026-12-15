// Shared building-age screening rules; not a diagnosis or clearance.
export function pollutantHints(year: number | null): string[] {
  if (year === null) return ['UNKNOWN: Bauhistorie und Einbauzeiten vor Eingriff klären.'];
  const hints: string[] = [];
  if (year <= 1993) hints.push('Asbestverdacht: Baubeginn und betroffene Materialien prüfen.');
  else if (year <= 1996) hints.push('Asbest: tatsächlichen Baubeginn zum Stichtag 31.10.1993 klären.');
  if (year < 1996) hints.push('Alte Mineralwolle bei entsprechendem Einbauzeitraum prüfen.');
  else if (year <= 2000) hints.push('Mineralwolle: Einbauzeitraum und Produktnachweis prüfen (TRGS 521).');
  if (year < 1949) hints.push('Bleianstriche, PAK und spätere Umbauten prüfen.');
  else if (year <= 1978) hints.push('PCB, PAK, Holzschutzmittel und alte Beschichtungen materialbezogen prüfen.');
  else if (year <= 1993) hints.push('Dichtungen, Kleber und Beschichtungen materialbezogen prüfen.');
  if (year >= 1994) hints.push('Material- und nutzungsspezifische Gefahrstoffprüfung; kein Ausschluss durch Baujahr.');
  return hints;
}
