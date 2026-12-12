# GeoPhoto Intelligence – Pilotabnahme und Scope Freeze

Stand: 13.12.2026 · Ergänzung zu M5-03 Building Intelligence. GeoPhoto ist eine Erweiterung des Kern-MVP Aluminiumfassade, kein eigenständiges Freigabekriterium für eine bautechnische Entscheidung.

## Product-Owner-Entscheidung
Das bestehende Foto-Raum-Konzept reicht für den geschützten IHK-Demonstrator aus. Die Nutzerin hat die zusätzlichen Schritte zum Erstellen und Verknüpfen von Räumen als zu kompliziert bewertet. Die Funktionsentwicklung wird vor der IHK-Abgabe eingefroren; ausstehende Sicherheits- und Speicherprüfungen bleiben offen. Keine vollständige Betriebsfreigabe behaupten.

## Nachweise
| Prüfung | Status | Evidenz |
|---|---|---|
| Serverstart | PASS | Render GeoPhoto startup READY |
| CI zur Integration | PASS | Runs 49039354948, 49039354950, 49039354951 |
| Raum erstellen, Upload, Adresszuordnung | PASS Browser | Nutzer-Selbsttest 13.12.2026 |
| Baustellen-/Büroansicht, Fotoabruf | PASS Browser | Getrennte Ansichten 00:28 MEZ, Foto sichtbar |
| JPG-Download | PASS Browser | Heruntergeladenes Bild als Nutzerdatei vorgelegt |
| Galerie im Gebäudemodul | PASS Browser | 00:31 MEZ, Commit 559500178f96446c0b31ec199416f348d21e39cd |
| Reload im selben Tab | PASS Browser | 00:32 MEZ, Nutzerbestätigung und Screenshot |
| Rollenisolierung | PASS Datenbank-Prüfzugang | GeoPhoto-Rolle ohne USAGE auf Validierungsschema |
| Abgleich mit produktiver DB | OFFEN | Neon-Read-only-Abgleich 13.12.: production 0 Räume/0 Fotos; isolierter Branch val05-original-restore 7 Räume/3 Fotos. Ein dokumentierter Browser-Testraum war per ID-Abgleich in beiden Branches nicht auffindbar. Produktives Ziel daher weiterhin nicht eindeutig nachgewiesen; keine Migration, keine Löschung. |
| Adressisolation, JSON, Löschung/Widerruf, Linkhinweis | OFFEN | Gezielte Retests erforderlich |
| Geräteübergreifende Gebäudeverknüpfung | POST-MVP | Aktuell sitzungsbezogene Linkverknüpfung |

Live-Deployment: dep-dcetg4126u3s738rk7e0, 13.12.2026 00:28 MEZ. CI ist keine empirische Nutzer- oder Sicherheitsfreigabe. Keine privaten Fotos, Adressen oder geheimen Raumlinks in Prüfunterlagen übernehmen.

## Restabnahme – keine neuen Funktionen
1. Neutralen synthetischen Testdatensatz nutzen; private Testräume über Schreibzugang widerrufen, nicht ohne ausdrückliche Zustimmung automatisch löschen.
2. JSON-Export prüfen; nur passende Gebäudeeinträge, keine Zugangsdaten.
3. Adressisolation mit zwei unterschiedlichen synthetischen Adressen im selben Raum prüfen.
4. Löschung eines neutralen Testfotos und Widerruf eines separaten Testraums aus Büro- und Baustellenansicht nachweisen.
5. Produktiven Datenbankabgleich anhand sicherer serverseitiger Nachweise klären; keine Secrets oder Fotoinhalte in Logs. Reload beweist Abruf über die Anwendung, nicht die Identität der kontrollierten Datenbank.
6. Veralteten Linkhinweis gezielt retesten; ggf. Fehlerkorrektur statt Funktionsausbau.

## Post-MVP Backlog: Building Photo Cloud
Hypothese: direkte Gebäudefotos ohne sichtbare Raumlinks reduzieren Bedienungsschritte, Zeit und Zuordnungsfehler.
- Automatische dauerhafte Verknüpfung anhand Projekt-/Gebäude-ID.
- Projektbezogene Benutzerkonten und geprüfte Lese-/Schreibberechtigungen.
- Geräteübergreifende Galerie; bestehende Bilder erst nach sicherer Migration umstellen.
- Akzeptanzkriterien: kein manuelles Linkkopieren im Normalprozess, automatischer Adressbezug, nachvollziehbare Zugriffsrechte, verifizierter Speicher- und Widerrufsnachweis.
- Nutzenhypothesen bleiben ungemessen. Empirische Validierung und unabhängige Fachprüfung des Kern-MVP bleiben separate Gates.

Miro: https://miro.com/app/board/uXjVENfy-Hg=/?moveToWidget=3458764693210432202
