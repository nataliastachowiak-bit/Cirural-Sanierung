# IHK-MVP: Abnahmestufen und interne Plausibilitätsprüfung
Stand 07.12.2026 · dokumentierte Testquellen, keine unterschriebene Fachfreigabe.

## Geltungsbereich
ResourceLoop AI unterstützt Entscheidungen, ersetzt keine Gutachten. Kernfall: Aluminium-Fassadenelement; GIS, Scanner und Gebäudevarianten sind Erweiterungen. DG-02 bleibt eine getrennte Dozentenentscheidung.

| Stufe | Status | Nachweis bzw. Voraussetzung |
|---|---|---|
| Technische Abnahme | Teilnachweise PASS; Gesamtabnahme offen | Produkt-CI 47905449050 PASS (161/161 dokumentiert), X/Y und GT-06, 6/6 Export-Regressionen; Pilot-CI 47911850851 PASS (162/162 dokumentiert). Historische Auditbefunde behoben; Export-Sichtprüfung und Online-Funktionsabnahme offen |
| Interne fachliche Prüfung | Regel- und Rechenplausibilität dokumentiert; F-01–F-07 persönlich bestätigt | Selbsterklärung der Projektleitung vom 07.12.; synthetische Referenzen, keine unabhängige Fachfreigabe |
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
Status: interne Methodik und synthetische Referenzen am 07.12.2026 persönlich bestätigt (F-01–F-07 laut IHK-Prüfregister); reale Quellen und unabhängige Fachfreigaben bleiben getrennt. Je Referenzfall Quellen, Eingaben, Sollrechnung, Abweichungen, Datum und verantwortliche Person dokumentieren. Chemie, Umwelt und Kreislaufwirtschaft innerhalb eigener Kompetenz prüfen; Bauphysik, Tragwerk, Brandschutz, konkrete Schadstoffe und Kostenschätzungen nicht pauschal freigeben. Unabhängige Prüfung und formale IHK-Anforderungen nicht ersetzen.

## Roadmap
Vor geschlossenen Nutzertests: technische Gates, sichere isolierte Testversion, abgestimmter Umfang, fachlich plausibilisierte Testunterlagen. Vor produktivem Einsatz: unabhängige fachliche Prüfung, Datenquellenvalidierung und Betriebsfreigabe. Keine Ergebnisse oder Freigaben vorwegnehmen.

## Synchronisierung der Abschlussaufgaben · 07.12.2026

| Aufgabe | Nachgewiesener Stand | Rest |
|---|---|---|
| DG-02 | Scope dokumentiert | Schriftliche Dozentenfreigabe |
| Browser/E2E und Exporte | Produkt-CI und X/Y bestanden; Export-Regression 6/6 | Vollständige visuelle und inhaltliche Exportprüfung |
| Live-Daten und Datenschutz | Dependency-Audit und Pilot-Sicherheitschecks bestanden | Live-Anbieter, Aufbewahrung, Logging, Betriebsfreigabe |
| Geschützter Pilot | Render LIVE; Anmeldung/Fall X laut dokumentiertem Nutzerscreenshot; Reset implementiert | Dashboard-Nachweise 0 statt 3, Y/Reset, direkter Link, Export und Mobilprüfung |
| Nutzervalidierung | Interne Eigenprüfung bestätigt | Reale A/B-Tests, Baseline, KPI-Istwerte |
| Abgabe | Vorarbeiten dokumentiert | Finaler Bericht, Präsentation, formale Abgabe |

Quellen: [Produkt-CI](https://github.com/nataliastachowiak-bit/Cirural-Sanierung/actions/runs/47905449050), [Pilot-CI](https://github.com/nataliastachowiak-bit/Cirural-Sanierung/actions/runs/47911850851), [Miro-Kanban](https://miro.com/app/board/uXjVENfy-Hg=/?moveToWidget=3458764690817426944). Geschütztes IHK-Cockpit b33d67e auf Render LIVE; dies ist keine Produktabnahme.
