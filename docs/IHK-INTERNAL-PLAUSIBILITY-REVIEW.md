# IHK-MVP: Abnahmestufen und interne Plausibilitätsprüfung
Stand 08.12.2026 · dokumentierte Testquellen, keine unterschriebene Fachfreigabe.

## Geltungsbereich
ResourceLoop AI unterstützt Entscheidungen, ersetzt keine Gutachten. Kernfall: Aluminium-Fassadenelement; GIS, Scanner und Gebäudevarianten sind Erweiterungen. DG-02 bleibt eine getrennte Dozentenentscheidung.

| Stufe | Status | Nachweis bzw. Voraussetzung |
|---|---|---|
| Technische Abnahme | Teilnachweise PASS; Gesamtabnahme offen | Produkt-CI 47905449050 PASS (161/161 dokumentiert), X/Y und GT-06, 6/6 Export-Regressionen; Pilot-CI 47911850851 PASS (162/162 dokumentiert). Historische Auditbefunde behoben; Live-Teilabnahme Desktop/Mobil und PDF X/Y bestanden; Excel-Inhalte X/Y laut Prüfprotokoll bestanden; vollständige native Excel-Sichtprüfung und Gesamtabnahme offen |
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
| Browser/E2E und Exporte | Produkt-CI und X/Y bestanden; Export-Regression 6/6 | PDF X/Y und Excel-Inhalte X/Y geprüft; native Excel-Gesamtsichtprüfung offen |
| Live-Daten und Datenschutz | Dependency-Audit und Pilot-Sicherheitschecks bestanden | Live-Anbieter, Aufbewahrung, Logging, Betriebsfreigabe |
| Geschützter Pilot | Render LIVE; Anmeldung/Fall X laut dokumentiertem Nutzerscreenshot; Reset implementiert | Dashboard korrigiert (3 Nachweise, 7 Lücken, UNKNOWN); X/Y-Retest und mobile Teilabnahme bestanden; initialer Resetfehler bleibt dokumentiert |
| Nutzervalidierung | Interne Eigenprüfung bestätigt | Reale A/B-Tests, Baseline, KPI-Istwerte |
| Abgabe | Vorarbeiten dokumentiert | Finaler Bericht, Präsentation, formale Abgabe |

Quellen: [Produkt-CI](https://github.com/nataliastachowiak-bit/Cirural-Sanierung/actions/runs/47905449050), [Pilot-CI](https://github.com/nataliastachowiak-bit/Cirural-Sanierung/actions/runs/47911850851), [Miro-Kanban](https://miro.com/app/board/uXjVENfy-Hg=/?moveToWidget=3458764690817426944). Geschütztes IHK-Cockpit b33d67e auf Render LIVE; dies ist keine Produktabnahme.

## Live-Abnahmeprotokoll 08.12.2026 (interne Prüfung)
- 00:33 Desktop X: 3 fehlende Nachweise, 7 Datenlücken, Ressourcen UNKNOWN. 00:34 Reset zunächst fehlgeschlagen; nach Schließen des zweiten Tabs und Neuladen Y erfolgreich. Ursache nicht gesichert.
- 00:35 Y: R2 48.000 EUR, R3 57.500 EUR netto; Fachprüfung erforderlich; alle vier MCDA-Gewichtungsprofile gesperrt.
- 00:45–00:49 iPhone/Safari: Zugang, Dashboard, Compass, Y→X und X→Y sowie KPI-Konsistenz anhand Nutzerscreenshots nachgewiesen. Kontextzeile teilweise abgeschnitten.
- PDF X/Y je 4 Seiten: X R2 47.000 EUR, R3 56.500 EUR; Y R2 48.000 EUR, R3 57.500 EUR; Masse und CO2 UNKNOWN; keine Rangfolge; DEMO. 15 strategiebezogene Prüfanforderungen vs. 3 Nachweisarten im Dashboard.
- Excel X/Y laut bisherigem Prüfprotokoll je 13 Blätter, keine Zellfehler, Kosten konsistent; Haupttabelle X gerendert, vollständige native Excel-Sichtprüfung offen. Dateinamen X/Y nicht unterscheidbar, leere Blätter ohne Hinweis. Originaldateien und Screenshots im Chat, nicht in diesem Repository archiviert.
- M4 bleibt Teilabnahme; keine externe Fachfreigabe, Nutzervalidierung oder DG-02 vorweggenommen.

## ASPM/IHK-Dokumentationssystem · 08.12.2026
- Persönlicher ASPM-Bereich: CI 47949763375 SUCCESS, Commit 0789107 LIVE.
- Geschützter Review: CI 47999629223 SUCCESS, Commit cc83c8d; 89 Funktionstests, Build und Datenschutzgate bestanden. Privater Miro-Verweis aus statischem Frontend entfernt.
- Render meldet separat b47dd0f LIVE; dessen CI 47999447339 scheiterte am Datenschutzmarker. Deployment des korrigierten, erfolgreich geprüften Commits und Online-Kontrolle bleiben offen; keine Gesamtfreigabe behauptet.
- QG-EXPORT: native Excel-Gesamtsicht und Klarstellung 3 eindeutige Nachweise vs. 15 variantenbezogene Anforderungen offen. DG-02 und Nutzervalidierung separat offen.

## Abschluss QG-EXPORT · 08.12.2026 (interne Abnahme)
Dieser Stand ersetzt die zuvor offenen Export- und Deployment-Restpunkte für den geschützten synthetischen X/Y-Pilotumfang.
- Pilot-CI [48004979356](https://github.com/nataliastachowiak-bit/Cirural-Sanierung/actions/runs/48004979356): 162/162, 25/25 Testdateien, 6/6 X/Y-Exporttests und Build PASS. Commit 4ed9a42; Render dep-dcbqn7eq1p3s73biqci0 LIVE bestätigt.
- Neu exportierte PDF X/Y (je vier Seiten, Originale im Chat): 3 eindeutige offene Nachweise und 15 Varianten-Zuordnungen ausdrücklich getrennt; Klimarisiken, Masse und CO2 UNKNOWN; keine MCDA-Rangfolge; DEMO. X 47.000/56.500 EUR, Y 48.000/57.500 EUR netto. Excel X/Y laut Prüfprotokoll konsistent.
- Native Excel-Sichtprüfung beider Dateien am 08.12.2026 von Projektverantwortlicher ausdrücklich bestätigt ('es passt hab gecheckt'); Eigenprüfung, keine unabhängige Excel-Abnahme. QG-EXPORT intern DONE; QG-ONLINE zuvor PASS (47950341267).
- ASPM main bb4792d LIVE, CI 48000803702 und 48000803582 PASS; geschütztes IHK a28982d LIVE, CI 48002133177 PASS. Historischer Deployment-Abgleich erledigt.
- M4: interne technische Abnahme des definierten synthetischen Pilot-/Exportumfangs bestanden; kein öffentliches Release, keine Aussage über reale Fachnachweise, Live-Datenanbieter, organisatorische Betriebsfreigabe oder empirische Produkt-KPIs. DG-02 und Nutzervalidierung offen. Externe Fachfreigabe für reale Projekte separat.

## QG-DATA · 08.12.2026 · Korrektur und Pilot-Retest
- Pflichtfeldlücken und Quellenquote auf einheitliche Pflichtfeldbasis umgestellt (6148098); exakte Regressionen f5738ac.
- CI [48018987213](https://github.com/nataliastachowiak-bit/Cirural-Sanierung/actions/runs/48018987213): 164/164 Tests, 25/25 Dateien PASS. Render dep-dcbs74m7bikc738ph4rg für f5738ac LIVE bestätigt.
- QG-EXPORT bisherige Abnahme bleibt dokumentiert; neue Datenqualitätswerte in Dashboard, Trust Center und Exporten erneut abgleichen. Geschützter Live-Retest noch offen; keine Reset-Automation ohne explizites QA-Fenster. QG-DATA/MVP-07 und vollständige M4-Abnahme bleiben bis zum Online-Nachweis offen. Frühere M4-Teilabnahme gilt nur für den vorherigen geprüften Umfang.

## Finale interne technische Abnahme · 08.12.2026, 11:56 MEZ
- Nutzerseitiger Live-Screenshot Fall X um 11:49 zeigte 13 % Vollständigkeit, 0 % Quellen, 10 Datenlücken, STOP mit 3 Nachweisen, jedoch KPI 0. Korrektur 1ce29f7 nutzt projectProofCounts im Data Trust Center. CI [48044040893](https://github.com/nataliastachowiak-bit/Cirural-Sanierung/actions/runs/48044040893) SUCCESS; Render dep-dcbu3fuq1p3s73bshtng LIVE.
- Screenshot 11:56 bestätigt Fall X: 13 %, 0 %, 0 KI-Hypothesen, 0 Konflikte, 10 Lücken, 3 offene fachliche Nachweise, STOP mit 3 UNKNOWN-Nachweisen. 7/7 Soll-Ist PASS. Screenshot im Chat; keine unabhängige Browserprüfung behauptet. Fall Y durch bisherige X/Y-Regression und früheren Live-E2E abgedeckt, kein erneuter Y-Live-Screenshot auf diesem Commit.
- QG-DATA vereinbarter Restpunkt intern DONE; QG-EXPORT und QG-ONLINE zuvor bestanden. MVP-07 / M4 interne technische Abnahme des definierten synthetischen Pilot-MVP bestanden auf Basis kumulativer Evidenz; keine erneute vollständige Live-E2E-Suite oder neue Exportdateien auf letztem Commit behauptet. DG-02, reale Nutzervalidierung, externe Fachfreigabe und produktive Betriebsfreigabe separat offen.
