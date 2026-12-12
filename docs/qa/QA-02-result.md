# QA-02 – Building Intelligence & GIS

**Status: PARTIAL PASS – keine vollständige technische Abnahme.**  
**Stand:** 12.12.2026 · **geprüfter Pilot-Commit:** `04c35752fb2eb5af7f7f606822575eb7124970ce`

## Automatisierte Nachweise

- Aktueller Protected Pilot CI: [Run 48966640653](https://github.com/nataliastachowiak-bit/Cirural-Sanierung/actions/runs/48966640653) – TypeScript-Prüfung, Produktionsbuild und Security-Prüfung erfolgreich; Gesamtregression: 169 Tests bestanden, 2 übersprungen.
- Synthetischer GIS-Provider-Smoke-Test im selben CI-Lauf: zehn Geocoding-Fälle (gültig, mehrdeutig, falsche Hausnummer, falsches Land, leer, Fallback, falsche PLZ, ungültige Koordinaten, Providerfehler und Offline) bestanden; Eingabevalidierung und vier Gebäude-Kontext-Szenarien ebenfalls bestanden.
- Export-Unit-Tests: drei Tests für eigenständigen Building-Intelligence-Export bestanden; UNKNOWN-Fallbacks, DEMO-Kennzeichnung und Disclaimer werden geprüft.
- Letzter Render-Deploy des geprüften Commits: [Deploy dep-dcejbot9fdbs73faooqg](https://dashboard.render.com/web/srv-dcbhgr3rjlhs73c35u80) – Build und Deploy erfolgreich, Service live.

## Noch offen – nicht als PASS ausweisen

1. Manuelle Browserprüfung mit einer freigegebenen öffentlichen Testadresse: Live Nominatim-Geocoding, exakte Adressbestätigung und Kartenmarker.
2. Live Overpass-Gebäudekontext und reale Layerprüfung: OSM, Satellit, Topografie und NRW-ALKIS-WMS; Quellenverfügbarkeit und Fallbacks dokumentieren.
3. Standortwechsel, manuelle Trefferwahl und Aktualisierung alter Risikodaten im Browser praktisch prüfen.
4. Building-Intelligence-PDF und XLSX in der veröffentlichten Anwendung tatsächlich herunterladen, öffnen und visuell kontrollieren.
5. Speichern, Neuladen und Datenkonsistenz im veröffentlichten Pilot praktisch prüfen.

**Grenze:** Der GIS-Smoke-Test verwendet Provider-Mocks und synthetische Daten. Er belegt die kontrollierte Adapterlogik, nicht die Erreichbarkeit oder fachliche Qualität externer Live-Daten. Der erfolgreiche Render-Deploy belegt den Betrieb der Anwendung, nicht die erfolgreiche Live-GIS-Interaktion im Browser.

**Abnahmestatus:** PARTIAL PASS. M5-03 bleibt offen, bis die manuellen Live-, Layer-, Speicher- und Exportprüfungen mit dokumentiertem Ergebnis abgeschlossen sind. Externe fachliche Plausibilitätsprüfung des Aluminiumfassaden-Kern-MVP und empirische Nutzervalidierung sind getrennte Quality Gates.

## Nächster Schritt

M5-03 im veröffentlichten Pilot mit einer ausdrücklich freigegebenen öffentlichen Testadresse durchführen; dabei keine privaten oder vertraulichen Gebäudeadressen verwenden. Erst nach realem Browser-Retest einzelne Punkte schließen.
