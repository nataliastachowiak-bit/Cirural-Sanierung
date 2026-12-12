# IHK-MVP: Abnahmestufen und interne Plausibilitätsprüfung
Stand 12.12.2026 · dokumentierte Testquellen und technische Release-Nachweise; keine unterschriebene externe Fachfreigabe.

## Geltungsbereich
ResourceLoop AI unterstützt Entscheidungen, ersetzt keine Gutachten. Kernfall: Aluminium-Fassadenelement; GIS, Scanner und Gebäudevarianten sind Erweiterungen. DG-02 bleibt eine getrennte Dozentenentscheidung.

| Stufe | Status | Nachweis bzw. Voraussetzung |
|---|---|---|
| Technische Abnahme | Teilnachweise PASS; Gesamtabnahme offen | CI Run 47860813458: 136 Tests, 12 Navigationen und MVP-E2E; erweiterte Browserprüfung Run 47863713481 noch nicht abschließend bestätigt; 8 Auditbefunde offen |
| Interne fachliche Prüfung | Regel- und Rechenplausibilität dokumentiert; Selbstprüfung offen | Register unten; Projektleitung prüft reale Quellen und bestätigt eigene fachliche Einschätzung separat |
| Externe Fachfreigabe | Offen / späterer Praxiseinsatz | Geeignete Fachverantwortliche prüfen konkrete Anwendungen; keine Zertifizierung behauptet |
| Nutzervalidierung | Offen | Reale Testaufgaben, Baseline, Zeit, Qualität und Feedback |

## M5-03 Building Intelligence · GIS-Quellen und Export-Release (12.12.2026)

### Technischer Release-Stand
- Git-Commit `84d102a97bfb70746f8432abe3a8b27356ae0707` auf `pilot/ihk-protected`; Render-Deployment `dep-dcek756k1f9s73ajo8c0` ist LIVE (12.12.2026, 12:53 MEZ).
- PDF-Export: Seitenumbrüche überarbeitet; Risikoblöcke werden zusammengehalten und der Abschnitt „Standort- und Umweltrisiken“ beginnt auf einer eigenen Seite.
- Excel-Export: professioneller ExcelJS-Serializer mit Deep-Emerald-Kopfzeile, Filter, fixierter Kopfzeile, Textumbruch und angepassten Spalten-/Zeilenhöhen.
- Quellen-URLs werden im Risikoregister angezeigt und in PDF/XLSX als Datenherkunft mit exportiert.
- Render-Build lief über TypeScript-Lint, Vite-Build und `tests/pilot-security.test.ts`. Die neue visuelle Browser-Abnahme der konkreten PDF-/XLSX-Dateien ist noch offen; Deployment-Live bedeutet nicht, dass der manuelle Download-Retest bereits bestanden ist.

### Offizielle Daten- und Auskunftsquellen
| Bereich | Quelle / Zugriff | Datenqualität und Grenze |
|---|---|---|
| Starkregen Bielefeld | [Stadt Bielefeld · Starkregengefahrenkarten (WMS)](https://bielefeld01.de/md/WMS/starkregengefahren?FORMAT=HTML_WMS) | Kommunale Simulation; Modell 2019, Layer-Metadaten 06.10.2021, Erfassungsmaßstab 1:1.000, CC BY 4.0. Kartenlayer und Szenario sind vor einer Bewertung standortbezogen zu prüfen. |
| Flusshochwasser NRW | [Hochwassergefahrenkarten NRW](https://www.hochwasserkarten.nrw.de/) und [OpenGeodata NRW](https://www.opengeodata.nrw.de/produkte/umwelt_klima/wasser/hochwasser/hwrm/) | WMS/WFS bzw. Download; Gefahrenkarten zeigen mögliche Ausdehnung und Tiefe. Keine Aussage ohne räumliche Abfrage für das konkrete Grundstück. |
| Geologie NRW | [Geologischer Dienst NRW · IS GK 50](https://data.gov.de/suche/daten/is-gk-50-ds-informationssystem-geologische-karte-von-nordrhein-westfalen-1-50-000-datensatz4c421) | WMS/Downloaddienst, Maßstab 1:50.000; Datensatz im Aufbau und nicht flächendeckend. Kein Baugrundgutachten. |
| Altlasten Bielefeld | [Altlastenkataster · Auskunft beantragen](https://service.bielefeld.de/detail/-/vr-bis-detail/dienstleistung/7264774/show) | Einfache Ja/Nein-Auskunft kostenfrei; detaillierte Unterlagen nur für Eigentümer oder Bevollmächtigte und ggf. gebührenpflichtig. Kein frei verfügbarer öffentlicher Grundstücksdatensatz. |
| Wetter/Klima | [DWD Climate Data Center](https://opendata.dwd.de/climate_environment/CDC/) | Offene Stations- und Rasterdaten; Zeitraum, Station, Variable und Repräsentativität müssen fachlich festgelegt werden. |

### Fachlicher Status
Die Quellen sind als prüfbare Einstiegspunkte im Produkt verlinkt. Sie wurden in diesem Release nicht automatisch für den Standort abgefragt oder als Gefahrenbefund importiert. Die sechs Risikokategorien bleiben deshalb `UNKNOWN` / `MANUAL_IMPORT_REQUIRED`, bis Quelle, Datenstand, räumliche Abdeckung und Grundstücksbezug nachvollziehbar geprüft und dokumentiert sind. Die Geologische Karte 1:50.000 ersetzt kein Baugrundgutachten; die Altlastenauskunft ersetzt keine Beprobung oder Sanierungsuntersuchung.

### Offener manueller Retest
1. Auf der Live-Version eine öffentliche Testadresse in Bielefeld eingeben, GIS-Einwilligung aktivieren und korrekten Adressmarker/Koordinaten prüfen.
2. PDF herunterladen und auf vollständige Seiten, zusammenhängende Risikoblöcke, Quellenhinweise, Disclaimer und UNKNOWN prüfen.
3. Excel herunterladen und in Excel/LibreOffice öffnen; Kopfzeile, Filter, fixierte Kopfzeile, Zeilenumbrüche, Spaltenbreiten und vollständige Quellen-URLs prüfen.
4. Prüfen, dass keine Quelle als automatisch abgerufen oder als Risikobefund dargestellt wird, solange keine Standortabfrage und Fachprüfung erfolgt ist.

**Abnahmestatus:** technischer Release LIVE; manueller Export- und GIS-Quellen-Retest offen; externe Fachprüfung, DG-02 und unabhängige Nutzervalidierung bleiben getrennte Quality Gates.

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
