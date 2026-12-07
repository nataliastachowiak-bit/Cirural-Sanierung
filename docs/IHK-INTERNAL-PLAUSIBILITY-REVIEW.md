# IHK-MVP: Abnahmestufen und interne Plausibilitätsprüfung
Stand 07.12.2026 · dokumentierte Testquellen, keine unterschriebene Fachfreigabe.

## Geltungsbereich
ResourceLoop AI unterstützt Entscheidungen, ersetzt keine Gutachten. Kernfall: Aluminium-Fassadenelement; GIS, Scanner und Gebäudevarianten sind Erweiterungen. DG-02 bleibt eine getrennte Dozentenentscheidung.

| Stufe | Status | Nachweis bzw. Voraussetzung |
|---|---|---|
| Technische Abnahme | Teilnachweise PASS; Gesamtabnahme offen | CI Run 47860813458: 136 Tests, 12 Navigationen und MVP-E2E; erweiterte Browserprüfung Run 47863713481 noch nicht abschließend bestätigt; 8 Auditbefunde offen |
| Interne fachliche Prüfung | Regel- und Rechenplausibilität dokumentiert; Selbstprüfung offen | Register unten; Projektleitung prüft reale Quellen und bestätigt eigene fachliche Einschätzung separat |
| Externe Fachfreigabe | Offen / späterer Praxiseinsatz | Geeignete Fachverantwortliche prüfen konkrete Anwendungen; keine Zertifizierung behauptet |
| Nutzervalidierung | Offen | Reale Testaufgaben, Baseline, Zeit, Qualität und Feedback |

## Prüfregister (synthetische Referenzen)
| ID | Bereich | Regelprüfung | Testquelle | Grenze |
|---|---|---|---|---|
| IP-01 | GIS / Risiken | UNKNOWN bei fehlender Quelle; kein Übertrag alter Befunde bei Standortwechsel | src/lib/environmentalRegister.test.ts, tests/qa02-gis-smoke.mjs | Keine Aussage über reale Gefahrenlage |
| IP-02 | Scanner | Verdacht führt zu Prüfbedarf; unbekannte Prüfkosten blockieren Gesamtbetrag | src/lib/scannerChecks.test.ts | Kein Labor- oder Schadensnachweis |
| IP-03 | Material | Quellen/Probe erforderlich; Abfallschlüsselformat; keine Hochstufung manuell erfasster Evidenz; EPD-Grenzen | src/lib/materialEvidence.test.ts | Keine tatsächliche Abfallklassifikation oder Schadstofffreigabe |
| IP-04 | Mengen | 12 − 2 = 10 m²; ungültige Geometrie abweisen; unbekannte Dichte bleibt offen | src/engine/calculations.test.ts | Keine vermessene Bestandsgeometrie |
| IP-05 | Kosten | 42.800 EUR netto × 1,19 = 50.932 EUR brutto; fehlende Preise nicht 0; dokumentierter Preisindex | src/lib/investmentAnalysis.test.ts, src/lib/regionalPrice.test.ts | Keine verifizierten Angebote/Marktpreise |
| IP-06 | Umwelt | Keine GWP-Berechnung ohne dokumentierte Systemgrenze; keine KI-Hypothese als Beleg | src/lib/materialEvidence.test.ts | Keine zertifizierte LCA |
| IP-07 | Compass / Varianten | Technische Ausschlüsse nicht kompensierbar; gleiche Bezugsgrößen und Systemgrenzen; keine Rangfolge bei kritischen Lücken | src/lib/mcdaGates.test.ts, src/lib/buildingDecision.test.ts | Keine reale Sanierungsfreigabe |

CI: https://github.com/nataliastachowiak-bit/Cirural-Sanierung/actions/runs/47860813458
Erweiterte Prüfung: https://github.com/nataliastachowiak-bit/Cirural-Sanierung/actions/runs/47863713481

## Selbstprüfung Projektleitung
Status: ausstehend. Je Referenzfall Quellen, Eingaben, Sollrechnung, Abweichungen, Datum und verantwortliche Person dokumentieren. Chemie, Umwelt und Kreislaufwirtschaft innerhalb eigener Kompetenz prüfen; Bauphysik, Tragwerk, Brandschutz, konkrete Schadstoffe und Kostenschätzungen nicht pauschal freigeben. Unabhängige Prüfung und formale IHK-Anforderungen nicht ersetzen.

## Roadmap
Vor geschlossenen Nutzertests: technische Gates, sichere isolierte Testversion, abgestimmter Umfang, fachlich plausibilisierte Testunterlagen. Vor produktivem Einsatz: unabhängige fachliche Prüfung, Datenquellenvalidierung und Betriebsfreigabe. Keine Ergebnisse oder Freigaben vorwegnehmen.
