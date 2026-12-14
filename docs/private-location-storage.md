# Private Standortfreigabe – dauerhafter Speicher

## Voraussetzungen
- Separater privater Cloudflare R2-Bucket mit EU-Jurisdiktion (nicht nur Standort-Hinweis).
- Keine öffentliche r2.dev-URL, keine öffentliche Custom Domain, keine automatische Lifecycle-Löschung für die Einladungsobjekte.
- Bucket-spezifischer S3-Zugang mit Object Read & Write. Zugangsdaten ausschließlich in Render Environment eintragen; niemals in GitHub, Screenshots, Miro oder Chat veröffentlichen.
- R2-Tarif und mögliche Mehrkosten im Cloudflare-Konto prüfen; keine automatische Kostenfreigabe durch diesen Code.

## Render-Konfiguration
Die folgenden Werte sind Platzhalter, keine tatsächlichen Zugangsdaten:
```text
RESOURCELOOP_R2_ACCOUNT_ID=<32-stellige Account-ID>
RESOURCELOOP_R2_BUCKET=<privater EU-Bucket>
RESOURCELOOP_R2_ACCESS_KEY_ID=<R2 S3 access key>
RESOURCELOOP_R2_SECRET_ACCESS_KEY=<R2 S3 secret>
RESOURCELOOP_R2_JURISDICTION=eu
RESOURCELOOP_LOCATION_REQUIRE_DURABLE=enabled
```

Der Server verwendet für EU-Buckets `https://<ACCOUNT_ID>.eu.r2.cloudflarestorage.com`. Bei fehlender oder fehlerhafter Konfiguration wird ein neuer Upload im verpflichtend dauerhaften Modus abgelehnt. Kein stiller Fallback auf temporären Speicher.

## Abnahme vor Freigabe
1. CI inklusive TypeScript, Build, Sicherheits- und Browserregression erfolgreich.
2. EU-Bucket und Zugriffsrechte bestätigen; keine realen persönlichen Fotos für technischen Ersttest.
3. Zwei synthetische Referenzbilder mit unterschiedlichen Testadressen verschlüsselt hochladen; Antwort `201`, `storage: DURABLE`, `expires: null` bestätigen.
4. Freigabelink und separaten Widerrufscode sicher aufbewahren. Beide Testbilder in separatem Browserkontext abrufen.
5. Kontrollierten Neustart bzw. Deployment nach Prüfung auf ungesicherte Pilotergebnisse durchführen; denselben Link erneut testen. Keine neue Einladung erstellen.
6. Mit falschem Widerrufscode muss die Löschung scheitern; mit richtigem Code muss die Freigabe entfernt werden. Danach Abruf beider Bilder ablehnen.
7. Keine personenbezogenen Testdaten, Geheimnisse oder Einladungslinks in Testprotokollen.
8. Erst danach persönliche Fotos erneut hochladen. Bestehende temporäre Einladungen werden nicht automatisch migriert; ein Neustart beendet diese. Widerrufscode privat sichern.

## Status
Code und simulierte Speicherprüfung sind keine Bestätigung der echten R2-Persistenz. Produktive Freigabe erst nach erfolgreicher Prüfung des tatsächlichen Speichers. Keine Änderung der IHK-Validierungsdaten oder des öffentlichen Teilnehmermodus beabsichtigt.
