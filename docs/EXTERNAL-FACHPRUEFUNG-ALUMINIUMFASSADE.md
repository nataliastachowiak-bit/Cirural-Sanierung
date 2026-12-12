# Externe fachliche Plausibilitätsprüfung – Kern-MVP Aluminiumfassade

**Stand:** 12.12.2026  
**Status:** PRÜFPROTOKOLL VORBEREITET · EXTERNE PRÜFUNG NOCH NICHT DURCHGEFÜHRT  
**Produkt:** ResourceLoop AI  
**Prüfgegenstand:** Entscheidungsunterstützung für ein Aluminium-Fassadenelement  
**Referenzstand:** Branch `pilot/ihk-protected`, Commit `04c35752fb2eb5af7f7f606822575eb7124970ce`

## 1. Zweck und Abgrenzung

Ziel ist eine unabhängige fachliche Plausibilitätsbeurteilung der im Kern-MVP abgebildeten Datenstruktur, Entscheidungslogik und fünf Kreislaufstrategien. Die Prüfung soll feststellen, ob die Ergebnisse unter den jeweils dokumentierten Annahmen fachlich nachvollziehbar sind, welche Nachweise fehlen und wo die Anwendung missverständliche oder zu weitgehende Aussagen macht.

ResourceLoop AI ist eine vorbereitende Entscheidungsunterstützung. Die Anwendung ersetzt weder ein Gutachten noch eine Tragwerks-, Brandschutz-, Schadstoff-, Produkt- oder Wiederverwendungsfreigabe. Die externe Prüfung ist keine Zertifizierung und keine behördliche oder normative Abnahme.

**Nicht Gegenstand dieser Prüfung:** die vollständige technische Abnahme von Building Intelligence/GIS (M5-03), die empirische Usability-Validierung, die Freigabe eines realen Bauvorhabens sowie die Zertifizierung eines Fassadensystems. Diese Prüfungen werden separat dokumentiert.

## 2. Geeignete prüfende Person

Gesucht wird eine unabhängige Fachperson mit nachweisbarer Berufserfahrung in mindestens einem relevanten Feld:

- Aluminium-Fassadensysteme, Gebäudehülle oder Fassadensanierung;
- Bauingenieurwesen, Konstruktion, Befestigung oder Rückbau;
- zirkuläres Bauen, Bauteilwiederverwendung oder Materialkreisläufe;
- Materialprüfung, Produktnachweise oder technische Gebäudeausrüstung mit Bezug zum Fassadenbauteil.

Die prüfende Person dokumentiert Rolle, Qualifikation, einschlägige Erfahrung und mögliche Interessenkonflikte. Eine Prüfung außerhalb des eigenen Fachgebiets wird als „nicht beurteilbar“ markiert und nicht als Freigabe interpretiert.

## 3. Prüfdatensatz und Vorbereitung

- Ausschließlich den gekennzeichneten DEMO-/synthetischen Referenzfall verwenden, sofern keine gesondert freigegebenen Projektdaten vorliegen.
- Keine personenbezogenen, vertraulichen oder nicht freigegebenen Gebäude- und Unternehmensdaten eingeben.
- Eingaben, Einheiten, Quellen, Datenstand und Annahmen vor Beginn gemeinsam festhalten.
- Unbekannte Werte bleiben `UNKNOWN`; sie dürfen nicht durch Schätzungen oder Nullwerte ersetzt werden.
- Für jede Aussage unterscheiden: dokumentierter Nachweis, Nutzereingabe, Berechnung, Hypothese und offene Fachprüfung.
- Die prüfende Person erhält einen zeitlich begrenzten, abgestimmten Zugang und eine kurze Einweisung. Zugangsdaten werden nicht in diesem Protokoll gespeichert.

## 4. Prüfablauf (ca. 45–60 Minuten)

1. **Ausgangslage bestätigen:** Bauteilidentität, Umfang, Abmessungen, Schichten, Materialbezeichnungen, Zustand, Verbindung und Rückbauannahmen prüfen. Datenlücken ausdrücklich markieren.
2. **Product Twin nachvollziehen:** Prüfen, ob Eingaben, Einheiten, Materiallagen, Nachweise, Fotos und Annahmen verständlich und konsistent dargestellt sind.
3. **Fünf Strategien einzeln prüfen:** KEEP, REPAIR/REUSE, REFURBISH, REMANUFACTURE und RECYCLE. Für jede Strategie Voraussetzungen, Ausschlussgründe, notwendige Prüfungen und realistische nächste Schritte beurteilen.
4. **Technische Nachweis-Gates prüfen:** Insbesondere Tragfähigkeit/Befestigung, Material-/Schadstoffnachweise sowie Brandschutz/Systemnachweis. Fehlende oder nicht fachlich belegte Nachweise müssen als offen erscheinen; eine positive Gesamtfreigabe oder Rangfolge darf daraus nicht entstehen.
5. **Kosten- und Umweltannahmen prüfen:** Mengen, Einheiten, Kostenpositionen, Preisstand, Restkosten, Nutzungsdauer, funktionale Vergleichsbasis, Systemgrenzen und Quellen kontrollieren. Fehlende Preise oder Umweltindikatoren dürfen nicht als null oder als gesicherte Einsparung erscheinen.
6. **Decision Compass und MCDA prüfen:** Gewichtungen, technische Ausschlüsse, Datenqualität und Sperrgründe nachvollziehen. Prüfen, ob kritische technische Lücken nicht durch gute Kosten- oder Umweltwerte kompensiert werden.
7. **Decision Memory und Exporte prüfen:** Nachvollziehbarkeit der Entscheidungsgrundlage, Annahmen, offenen Prüfungen und Statusangaben beurteilen. Export und Oberfläche dürfen keine stärkere Sicherheit vermitteln als die zugrunde liegenden Daten.
8. **Rückmeldung dokumentieren:** Beobachtete Stärken, fachliche Einwände, fehlende Nachweise und konkrete Änderungsvorschläge mit betroffener Funktion festhalten.

## 5. Bewertungsbogen

Für jedes Kriterium eine Bewertung wählen und kurz begründen:

- **0 – nicht plausibel / irreführend**
- **1 – teilweise plausibel, wesentliche Lücke**
- **2 – unter benannten Bedingungen plausibel**
- **3 – plausibel und nachvollziehbar**
- **N/B – nicht beurteilbar / außerhalb des Fachgebiets**

| ID | Prüfkriterium | Leitfrage | Bewertung |
|---|---|---|---|
| F-01 | Eingabedaten | Sind Bauteil, Umfang, Maße, Einheiten und Datenstatus ausreichend klar? | offen |
| F-02 | Materialaufbau | Sind Schichten, Materialbezeichnungen und fehlende Materialdaten nachvollziehbar? | offen |
| F-03 | Zustand | Ist die Zustandsbeschreibung für die jeweilige Entscheidung ausreichend und angemessen begrenzt? | offen |
| F-04 | Verbindung/Rückbau | Werden Verbindungstyp, Demontierbarkeit und mögliche Verluste realistisch berücksichtigt? | offen |
| F-05 | KEEP | Sind Voraussetzungen und Grenzen des Bestandserhalts verständlich? | offen |
| F-06 | REPAIR/REUSE | Sind Reparierbarkeit, Prüfung und Wiederverwendungsvoraussetzungen nachvollziehbar? | offen |
| F-07 | REFURBISH | Sind Aufarbeitungsschritte, technische Grenzen und zusätzliche Prüfungen plausibel? | offen |
| F-08 | REMANUFACTURE | Ist klar, welche Aufarbeitung/Neufertigung gemeint ist und welche Nachweise erforderlich sind? | offen |
| F-09 | RECYCLE | Sind Trennung, Materialreinheit, Verluste und Verwertungsannahmen ausreichend transparent? | offen |
| F-10 | Technische Gates | Werden Tragfähigkeit/Befestigung, Material/Schadstoffe und Brandschutz als offene Nachweise behandelt, solange Belege fehlen? | offen |
| F-11 | Kosten | Sind Mengen, Kostenpositionen, Preisstand, Restkosten und Unsicherheiten nachvollziehbar? | offen |
| F-12 | Umwelt | Sind Massenbilanz, funktionale Gleichwertigkeit, Nutzungsdauer und Systemgrenze transparent? | offen |
| F-13 | MCDA | Sind Gewichtungen und Sperrlogik verständlich; bleiben technische Ausschlüsse nicht kompensierbar? | offen |
| F-14 | Datenvertrauen | Sind Quelle, Status, Datum, Annahme und UNKNOWN-Fallback eindeutig unterscheidbar? | offen |
| F-15 | Bericht/Entscheidung | Können Dritte die Empfehlung, ihre Grenzen und die nächsten Prüfungen nachvollziehen? | offen |

## 6. Kritische Befunde und Abbruchkriterien

Die Prüfung wird für den betroffenen Punkt als **NO-GO / Korrektur erforderlich** dokumentiert, wenn mindestens einer dieser Fälle auftritt:

- eine abschließende Empfehlung oder Rangfolge wird trotz fehlender kritischer technischer Nachweise als freigegeben dargestellt;
- UNKNOWN, fehlende Preise oder fehlende Umweltwerte werden als Null, „niedriges Risiko“ oder gesicherte Einsparung interpretiert;
- eine KI-Hypothese oder allgemeine Baualtersannahme wird wie ein gemessener oder fachlich bestätigter Befund behandelt;
- Quelle, Bezugsgröße, Einheit, Systemgrenze oder Geltungsbereich sind nicht nachvollziehbar;
- ein Export widerspricht der Oberfläche oder verschweigt offene Prüfungen;
- eine Strategie wird ohne nachvollziehbare technische Voraussetzung als praktisch umsetzbar dargestellt.

Kritische Befunde werden nicht durch einen Durchschnittsscore relativiert.

## 7. Ergebnis und Maßnahmenregister

**Gesamtergebnis (nach Durchführung auswählen):**
- [ ] Fachlich plausibel innerhalb der dokumentierten Grenzen
- [ ] Mit Auflagen / konkreten Korrekturen plausibel
- [ ] Wesentliche Korrekturen erforderlich
- [ ] Nicht beurteilbar (Fachgebiet oder Nachweise reichen nicht aus)

| Finding-ID | Kriterium | Beobachtung / Beleg | Schweregrad | Empfohlene Korrektur | Verantwortlich | Retest |
|---|---|---|---|---|---|---|
| FND-01 | offen | nach Prüfung ausfüllen | offen | offen | offen | offen |

**Prüfende Person:** offen  
**Qualifikation / Erfahrung:** offen  
**Datum / Dauer:** offen  
**Geprüfter Build / Commit:** offen  
**Verwendeter Testfall / Datenstand:** offen  
**Einschränkungen der Prüfung:** offen  
**Unterschrift / Bestätigung der prüfenden Person (falls vereinbart):** offen

## 8. Umgang mit Ergebnissen

Jeder Befund wird in den Product Backlog übernommen, nach Kritikalität priorisiert und mit einer verantwortlichen Person versehen. Änderungen an Entscheidungsregeln, Datenstatus, Exporten oder technischen Gates benötigen einen gezielten Retest. Ein Befund gilt erst nach dokumentiert erfolgreichem Retest als geschlossen.

Das Ergebnis wird als externe fachliche Plausibilitätsprüfung dokumentiert. Es darf nicht als Zertifizierung, baurechtliche Freigabe, Schadstoffentwarnung oder technische Systemzulassung bezeichnet werden.

## 9. Trennung der Quality Gates

| Gate | Zweck | Status am 12.12.2026 |
|---|---|---|
| Technische Software-QA | Funktion, Sicherheit, Regression und Deployment | CI-Tests bestanden; manuelle Live-/Exportprüfung teilweise offen |
| M5-03 Building Intelligence | Live-GIS, Layer, Speichern, PDF-/Excel-Download und Sichtprüfung | noch nicht vollständig abgenommen |
| Externe fachliche Plausibilitätsprüfung | Unabhängige Beurteilung der Aluminiumfassaden-Logik | Protokoll vorbereitet; Prüfung offen |
| Empirische Nutzervalidierung | Aufgabenverständnis, Zeit, Fehler, Erfolg und Nutzen | offen |

**Leitprinzip:** Nur tatsächlich durchgeführte Prüfungen und dokumentierte Ergebnisse werden als PASS oder Freigabe ausgewiesen.
