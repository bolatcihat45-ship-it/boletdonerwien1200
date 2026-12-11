# Telefonbestellung und gemeinsamer Bestellspeicher

## Bestand und Schutz des Frontends

Die veröffentlichte BOLET-Seite basiert auf der vorhandenen, deutsch/türkischen `bolet1200wien.html` mit dunklem Premium-Look, goldenen Akzenten und mobiler Anrufleiste. Diese Seite wird als Startseite `index.html` in den Vite-Build übernommen; der Dateiname `bolet1200wien.html` bleibt zusätzlich als Alias verfügbar. Menü, Preise, Fotos und bestehende Abschnitte bleiben dabei erhalten. Ergänzt wurden nur ein Abschnitt zur KI-Telefonbestellung, ein Navigationslink und eine Statusanzeige. Die Anrufschaltflächen rufen weiterhin `+43 660 6980025` an. Erst eine geprüfte Weiterleitung dieser Nummer lässt dort den Telefonassistenten antworten.

Das Projekt enthält Website- und Telefonbestellungen mit gemeinsamer Datenbank. Kunden können Produkte entweder im Browser-Assistenten oder manuell in der Speisekarte auswählen, in den Warenkorb legen, Sonderwünsche notieren und eine gewünschte Abholzeit angeben. Der Checkout sendet eine ausdrücklich bestätigte Bestellung an `/api/orders`. Mitarbeitende sehen dieselben gespeicherten Bestellungen separat unter `/siparisler.html` (der bisherige Pfad `/mitarbeiter.html` bleibt verfügbar) und aktualisieren den Küchenstatus dort.

**Menüfreigabe:** Die Kundenkarte, der Browser-Assistent, der Serverkatalog und der Vapi-Beispielkatalog sind an die vom Betreiber gesendete Preistafel angeglichen. Die Foto-Tafel nennt unter anderem Hühner Döner Sandwich 5,50 €, Rind Döner Sandwich 6,50 €, Pizza Schnitte 1,90 € und Weichkäse 0,80 €. Eine separate Familienpizza für 18 € steht dort nicht; 50 cm ist die große Familiengröße. Der allgemeine Schnitzel-Eintrag mit nur ungefähr bekanntem Preis bleibt für automatische Bestellungen gesperrt. `MENU_VERIFIED` bleibt trotzdem standardmäßig `false`, bis BOLET bestätigt, dass die Foto-Tafel noch aktuell ist. Solange es `false` ist, lehnt das Backend Telefon- und Website-Bestellungen ab.

## Was implementiert ist

- Vercel Node.js Functions unter `/api`: Status, Website-Bestellungen, Vapi-Tool-Webhook und geschützte Telegram-Wiederholung.
- Eine KI-Telefonsektion im vorhandenen Seitenlayout. Sie bietet keinen Textchat und behauptet keinen aktiven Assistenten: `/api/status` schaltet sie erst nach allen Freigaben auf „aktiv“; sonst ruft der Button direkt BOLET an.
- PostgreSQL-Schema für Telefonentwürfe, bestätigte Bestellungen und ein dauerhaftes Benachrichtigungs-Postfach.
- Serverberechnung nur aus dem gemeinsamen Menübestand in Euro-Cent; der ungefähre Schnitzelpreis ist für automatische Bestellungen gesperrt.
- Telefonablauf in zwei Schritten: `prepare_pickup_order` speichert nur einen befristeten Entwurf; `confirm_pickup_order` speichert eine Bestellung erst nach einer eindeutigen Ja-Formulierung.
- Eindeutiger Telefon-Schlüssel pro Vapi-Anruf und Website-Idempotenzschlüssel verhindern doppelte Bestellungen durch Wiederholungen.
- Nur Selbstabholung. Die gewünschte Zeit wird als Kundenwunsch gespeichert und bleibt als „vom Geschäft zu bestätigen“ markiert.
- Browser-Assistent und manuelle Speisekarte verwenden dieselbe Warenkorb-/Checkout-Oberfläche. Sonderwünsche werden mit maximal 240 Zeichen gespeichert und an den Mitarbeiterbereich sowie die Telegram-Nachricht übergeben; mögliche Aufpreise werden nicht erfunden und müssen vom Geschäft bestätigt werden.
- Eigenständiger, durch `STAFF_DASHBOARD_TOKEN` geschützter Mitarbeiterbereich unter `/siparisler.html` (der bisherige Pfad `/mitarbeiter.html` bleibt verfügbar); er zeigt aktive Website- und Telefonaufträge und unterstützt Statusschritte bis zur Abholung.
- Bestellung und Telegram-Aufgabe werden im selben SQL-Statement dauerhaft angelegt. Ein Telegram-Fehler löscht die Bestellung nicht; Fehler, Versuchszahl und nächster Versuch stehen in der Outbox.
- Ein geschützter API-Endpunkt kann fällige Benachrichtigungen manuell erneut zustellen; der tägliche Vercel-Cron prüft zusätzlich bis zu zehn fällige Nachrichten und bereinigt abgelaufene Entwürfe.
- Alle Zugangsdaten bleiben in serverseitigen Variablen. `.env.example` enthält nur leere Platzhalter.

## Noch nicht aktiv / Grenzen

Telefonate sind noch nicht verbunden und es werden keine echten Bestellungen angenommen. Dafür fehlen ein Vapi-Assistent, eine für Vapi erreichbare Telefonnummer/Weiterleitung, eine eingerichtete Datenbank, ein Telegram-Bot und eine geprüfte Produktionskonfiguration. Alle drei Schalter sind standardmäßig `false`; ohne alle nötigen Verbindungen antworten Bestell-APIs mit „nicht aktiviert“.

Die Website-Bestelloberfläche ist vorbereitet, aber echte Annahme bleibt standardmäßig gesperrt. `WEBSITE_ORDERS_ENABLED` und alle allgemeinen Freigaben müssen erst nach Datenbankmigration, Menüprüfung, Telegram-Test und Datenschutz-/Aufbewahrungskonfiguration gesetzt werden. Eine lokal per `file://` geöffnete HTML-Datei hat keinen Backendzugriff und kann keine echte Bestellung senden.

Die App kann eine gewünschte Abholzeit nicht gegen Küche, Auslastung oder Lagerbestand prüfen. Auch nach Kundenbestätigung wird die Zeit deshalb nicht als garantiert angezeigt. Telegrams `ok: true` bedeutet, dass Telegram die Nachricht angenommen hat; es beweist nicht, dass der Empfänger sie gelesen hat. Die Outbox-Zustellung ist „mindestens einmal“: bei einem seltenen Prozessabbruch unmittelbar nach erfolgreichem Senden kann ein erneuter Versuch eine zweite Telegram-Nachricht erzeugen. Es wird dabei keine zweite Bestellung angelegt. `ORDER_RETENTION_DAYS` steuert, wann bestätigte Bestellungen inklusive Outbox gelöscht werden; der Wert muss nach Prüfung der gesetzlichen Pflichten festgelegt werden. Es gibt keinen Standardwert.

## Kosten vor jeder Aktivierung

Die Integration wurde nicht bei externen Diensten angelegt und löst keine Gebühren aus. Erst eine eigene Registrierung/Telefonverbindung und live geschaltete Anrufe verursachen Kosten.

- **Vapi:** Die aktuelle öffentliche Vapi-Kalkulation nennt 0,05 US-Dollar je Gesprächsminute Plattformgebühr. Als bloßes Beispiel ergibt die auswählbare Kombination Deepgram/OpenAI/ElevenLabs bei 1.000 Minuten etwa 82–129 US-Dollar pro Monat vor österreichischer Telefonie und Steuern; Modell und Stimme ändern den Betrag. Das kostenlose Vapi-Testtelefon nutzt US-Vorwahlen und eingehende Anrufe sind trotzdem kostenpflichtig. Für die österreichische Betriebsnummer ist eine unterstützte eigene Nummer oder Weiterleitung nötig. [Vapi-Preise und Kalkulator](https://vapi.ai/pricing) · [Vapi-Telefonnummern](https://docs.vapi.ai/phone-calling)
- **Telefonnetz (Beispiel Twilio Österreich):** veröffentlicht sind derzeit für eingehende lokale und Mobilnummern jeweils 0,0107 US-Dollar/Minute plus 1 bzw. 6 US-Dollar/Monat für die Nummer. KI-Dienst, Weiterleitung, Steuern und Gebühren des aktuellen Anbieters können zusätzlich anfallen. Die bestehende BOLET-Nummer darf nicht portiert oder umgeleitet werden, bevor der aktuelle Mobilfunkvertrag und Rückfall auf normales Klingeln geprüft wurden. [Twilio-Preise Österreich](https://www.twilio.com/de-de/voice/pricing/at)
- **Vercel:** die Hobby-Stufe ist laut Vercel für persönliche, nicht kommerzielle Nutzung; für den Geschäftsbetrieb nennt Vercel aktuell Pro ab 20 US-Dollar/Monat zuzüglich Steuern/verbrauchsabhängiger Nutzung. [Vercel-Pläne](https://vercel.com/pricing) · [Hobby-Einschränkung](https://vercel.com/docs/plans/hobby)
- **Neon Postgres:** Vercel Marketplace nennt Tarife ab 0 US-Dollar; kostenpflichtige Nutzung kann je nach Verbrauch/Plan anfallen. [Neon auf Vercel](https://vercel.com/marketplace/neon/neon)
- **Telegram:** Bot API `sendMessage` ist die Benachrichtigungsschnittstelle; es wurde kein Bot angelegt. Bot API Erfolg wird nur als von Telegram angenommen, nicht als gelesen, ausgewiesen. [Telegram Bot API](https://core.telegram.org/bots/api)

Preise/Angebote können sich ändern. Prüfe sie im jeweiligen Dashboard, bevor du Zahlungsdaten hinterlegst oder Nummern bestellst.

## Einrichtung

### 1. Vercel-Projekt

Das bestehende Vercel-Projekt `boletdonerwien1200` verwendet `customer-site` als Root Directory. Live sind `https://boletdonerwien1200.vercel.app/` und der Alias `https://boletdonerwien1200.vercel.app/bolet1200wien.html`. `vercel.json` setzt `npm run build` und `dist`; die API-Dateien unter `customer-site/api/` werden in diesem Projekt bereitgestellt. Die aktuelle Kundenwebsite ist bereits veröffentlicht. Für Bestellfunktionen zuerst ein separates Preview-/Staging-Projekt mit Testzugängen verwenden; bis zur Prüfung keine echten Bestellungen freischalten.

### 2. Neon-Datenbank

1. Ein Neon-Postgres-Projekt über Vercel Marketplace oder Neon anlegen und die gepoolte Datenbank-URL aus dem Anbieter-Dashboard kopieren.
2. `db/001_orders.sql` auf einer neuen Datenbank ausführen. Bei einer bestehenden Datenbank anschließend `db/002_staff_workflow.sql` ausführen, damit Status und Mitarbeiter-Warteschlange angelegt werden.
3. `DATABASE_URL` nur lokal in `.env.local` oder in Vercel **Project → Settings → Environment Variables** für Preview eintragen. Niemals in Frontend-Code, GitHub oder Screenshots ablegen.
4. Vor Produktion eine eigene Datenaufbewahrungs- und Datenschutzregel prüfen und `ORDER_RETENTION_DAYS` festlegen. Der tägliche Cron löscht abgelaufene Entwürfe und Bestellungen samt Outbox nach dieser Frist.

Neon-Treiber unterstützt HTTP-Abfragen und nicht-interaktive Transaktionen für serverlose Umgebungen. [Treiberhinweise](https://github.com/neondatabase/serverless#sessions-transactions-and-node-postgres-compatibility)

### 3. Telegram auf dem Telefon des Vaters

1. Über `@BotFather` einen Bot erstellen und den Bot-Token nur im sicheren Passwortspeicher aufbewahren.
2. Der Empfänger öffnet den Bot auf seinem Telefon und sendet einmal `/start`; Telegram-Bots können private Chats nicht selbst beginnen.
3. Die Chat-ID sicher aus der Bot-Update-Antwort oder einem vertrauenswürdigen Bot-Setup auslesen.
4. In Vercel Preview `TELEGRAM_BOT_TOKEN` und `TELEGRAM_CHAT_ID` setzen. Einen Test mit nicht echtem Bestellinhalt durchführen und Telegrams Antwort `ok: true` kontrollieren.
5. Bei Ausfall: geschützten Endpunkt `POST /api/notifications/retry` mit `Authorization: Bearer <ADMIN_SECRET>` aufrufen. Er prüft bis zu zehn fällige Outbox-Einträge. Ein täglicher Vercel-Cron versucht außerdem bis zu zehn fällige Nachrichten erneut. Das Token nicht in Shell-History, Git oder Browser-Code speichern.

### 4. Vapi / echte Anrufe

1. Vapi-Konto und Assistant manuell anlegen. `docs/VAPI-ASSISTANT.md` als Systemanweisung verwenden und die Tools aus `docs/vapi-tools.example.json` im Dashboard hinzufügen.
2. Für den gespeicherten Assistant/die Nummer eine Vapi Custom Credential vom Typ Bearer Token mit `VAPI_WEBHOOK_TOKEN` konfigurieren. Die Server-URL lautet `https://<deine-vercel-domain>/api/vapi`. Credential an Phone Number oder Assistant binden; nicht als Inline-Wert in ein öffentliches Repo schreiben.
3. Vapi-Transcriber, Stimme und Modell für Deutsch/Türkisch wählen und echte Testanrufe mit beiden Sprachen durchführen. Preise im Dashboard vor Auswahl prüfen.
4. Für die bestehende `+43 660 6980025` ist ein Betreiberwechsel/Portierung nicht automatisch eingerichtet. Zuerst Mobilfunkanbieter fragen, ob eine bedingte Anrufweiterleitung zur ausgewählten Vapi-kompatiblen Nummer möglich ist und welche Gebühren anfallen. Normales Klingeln/Rückfall testen. Vapi unterstützt Import-/BYO-Verbindungen, aber die konkrete Verfügbarkeit der österreichischen Nummer muss der Telefonanbieter bestätigen.
5. Aufzeichnungen/Transkriptaufbewahrung im Vapi-Konto deaktivieren oder minimieren, sofern verfügbar. Die Website-Datenschutzerklärung und die Auftragsverarbeitungsverträge müssen vor Livebetrieb den tatsächlichen Anbietern und der gewählten Speicherung entsprechen.

### 5. Umgebungsvariablen

Diese Werte in Vercel Preview und lokal in `.env.local` eintragen, nie in öffentliche Clientvariablen wie `VITE_*`:

| Variable | Zweck |
| --- | --- |
| `DATABASE_URL` | Neon Postgres-Verbindung |
| `TELEGRAM_BOT_TOKEN` | Serverseitiges Bot-Token |
| `TELEGRAM_CHAT_ID` | Zielchat des Vaters |
| `VAPI_WEBHOOK_TOKEN` | Bearer-Secret des Vapi-Webhooks |
| `ADMIN_SECRET` | Schutz der Wiederholungsfunktion |
| `SITE_ORIGIN` | Exakte HTTPS-URL der Website, z. B. Vercel-Domain |
| `STAFF_DASHBOARD_TOKEN` | Zufälliges Mitarbeiter-Passwort (mindestens 32 Zeichen); nur serverseitig speichern |
| `CRON_SECRET` | Bearer-Geheimnis für tägliche Bereinigung und erneute Zustellung |
| `ORDERS_ENABLED` | Globaler Freigabeschalter; zunächst `false` |
| `VOICE_ORDERS_ENABLED` | Telefonauftrag; zunächst `false` |
| `WEBSITE_ORDERS_ENABLED` | Website-Auftrag; zunächst `false` |
| `DATABASE_SCHEMA_READY` | `true` erst nach Ausführen und Prüfen der Migration |
| `TELEGRAM_TESTED` | `true` erst nach erfolgreichem Test an den Zielchat |
| `VAPI_PHONE_ROUTE_VERIFIED` | `true` erst nach geprüftem österreichischem Nummernweg und Rückfall |
| `PRIVACY_NOTICE_UPDATED` | `true` erst nachdem Datenschutztext/Anbieterhinweise aktualisiert wurden |
| `ORDER_RETENTION_REVIEWED` | `true` erst nachdem BOLET eine Aufbewahrungsregel geprüft hat |
| `MENU_VERIFIED` | `true` erst nachdem alle KI-Produktnamen und -Preise mit der veröffentlichten Websitekarte abgeglichen wurden |
| `ORDER_RETENTION_DAYS` | Nach Prüfung festgelegte Frist (ganze Tage, 1–36500); leer bedeutet keine Aktivierung |

Schalter und Prüffelder erst nach erfolgreich abgeschlossener Preview-Prüfung auf `true` setzen. Die Datenschutzerklärung und Aufbewahrungsregel müssen vor der ersten echten Bestellung angepasst/geprüft werden. Es gibt noch keine Produktionsfreigabe.

## Testen und Veröffentlichen

1. `npm install`, dann `npm test` und `npm run build` lokal ausführen.
2. Deploy in Vercel als Preview mit Testdatenbank, Test-Telegram-Bot und eigener Testnummer. Keine echte BOLET-Nummer auf eine ungetestete KI umleiten.
3. Für Bestelltests beide Schalter nur im isolierten Preview/Testsystem aktivieren. Negative Antworten, Korrekturen, ungültige IDs, Mengen, ungefähren Schnitzelpreis, Telegram-Ausfall, doppelte Vapi-Tool-Aufrufe und gewünschte Abholzeit prüfen.
4. `GET /api/status` zeigt nur, ob Einstellungen vorhanden sind; es zeigt keine Geheimnisse.
5. Vor Livebetrieb Rechts-/Datenschutzangaben, Aufbewahrungsfrist, Ausfallszenario, Nummernweiterleitung, Kostenlimit und Datenschutzrollen prüfen. Erst nach separater Freigabe echte Zugangsdaten in Vercel Production setzen.

Die Vercel-Bereitstellung der Kundenwebsite ist aktiv. Echte Website-/Telefonbestellungen, Telegram-Verbindung und Telefonweiterleitung bleiben abhängig von den Production-Variablen und deren Vorabprüfungen. Live-Status: `https://boletdonerwien1200.vercel.app/api/status`. Vercel-Cron läuft nur nach Production-Deployment; der konfigurierte tägliche Zeitplan ist 03:00 UTC. Vercel startet fehlgeschlagene Cron-Aufrufe nicht automatisch erneut. Die geschützte Wiederholungs-API bleibt deshalb zusätzlich verfügbar. Für Vercel Hobby ist höchstens ein Cron-Lauf pro Tag erlaubt; für den Geschäftsbetrieb Vercel-Plan und Nutzungskosten vor Deploy prüfen.
