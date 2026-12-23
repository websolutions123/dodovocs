# Dodo als iPhone-App

Das Xcode-Projekt bettet die Web-App aus dem Hauptordner ein (`index.html`, `app.js`, `styles.css`, `dodo.js`, `icons/`).
Beim Bauen kopiert der Schritt „Web-App kopieren“ diese Dateien in die App. Änderungen an der Web-App landen also automatisch in der nächsten iPhone-Version.

Zusätzlich zur Web-Version kann die App:
- **echte Mitteilungen** schicken: zur gewählten Uhrzeit, nur an Tagen mit fälligen Wörtern, ohne Server.
- **die Zahl fälliger Wörter am App-Icon** anzeigen.
- **Sicherungen über das iOS-Teilen-Menü** exportieren.

## Im Simulator starten
1. `ios/Dodo.xcodeproj` in Xcode öffnen.
2. Oben ein iPhone als Ziel wählen und ▶︎ drücken.

## Auf dein iPhone bringen (kostenlos)
1. iPhone per Kabel anschließen und auf dem iPhone „Diesem Computer vertrauen“ bestätigen.
2. In Xcode: Projekt „Dodo“ → Target „Dodo“ → **Signing & Capabilities** → bei *Team* deine Apple-ID wählen
   (über „Add an Account…“, falls noch keine da ist).
3. Falls Xcode meldet, dass die Bundle-ID vergeben ist: *Bundle Identifier* ändern, z. B. `com.deinname.dodo`.
4. Oben dein iPhone als Ziel wählen und ▶︎ drücken.
5. Beim ersten Mal auf dem iPhone: Einstellungen → Allgemein → VPN & Geräteverwaltung → deinem Entwicklerprofil vertrauen.
   Ab iOS 16 zusätzlich: Einstellungen → Datenschutz & Sicherheit → **Entwicklermodus** einschalten.

Mit einer kostenlosen Apple-ID läuft die App **7 Tage**. Danach einfach wieder aus Xcode starten.
Deine Wörter bleiben dabei erhalten. Mit dem Apple Developer Program (99 €/Jahr) läuft sie ein Jahr.

Hinweis: Die App speichert ihre Wörter getrennt von der Safari-Version. Zum Übertragen in Safari
„Exportieren“ und in der App „Importieren“ nutzen.
