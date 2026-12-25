# Meetmaat
Web-app (PWA) om bouwtekeningen (PDF/foto) te openen, te ijken en maten af te lezen voor uitzetten in het werk.
- Alles zit in index.html (HTML, CSS en JS in één bestand). Geen build-stap, geen frameworks. pdf.js staat in vendor/.
- Taal in de app: Nederlands, komma als decimaalteken; maatvoering in mm zonder duizendtalpunt (47970).
- Draait op johndeere6110.github.io naast Zaaihulp en Perceelkaart: localStorage, IndexedDB en caches zijn gedeeld.
  Gebruik alleen sleutels/namen met voorvoegsel "meetmaat" en ruim in sw.js nooit caches van andere apps op.
- Verander bestaande opslagsleutels niet, anders zijn gebruikers hun ijking en metingen kwijt.
- Gebruik geen alert(), confirm() of prompt(); bevestigen gaat met twee keer tikken ("Zeker? Tik nogmaals").
- Bij elke wijziging: verhoog het versienummer in sw.js (meetmaat-v1 -> v2 enz.).
- Push direct naar main, zonder pull request.

## Achtergrond (voor nieuwe sessies)
- Gebruiker werkt in grondwerk/bestrating (klinkers, kolken, laser). Antwoord kort, informeel, in het Nederlands; geen programmeurstaal.
- Hoogtes intern in mm, tonen in cm (`fmtPeil`). Afschot intern als fractie, tonen **alleen in %** (`pctTxt`/`fmtAfschot`), geen 1:x of mm/m.
- Per tekening opgeslagen in localStorage `meetmaat:<naam|grootte|pN>` (`st`). Items: dist/poly/area/set.
  set-item kan `soort` (nul/kolk/put/goot/punt) en `h` (mm) hebben; lijn kan `pl` hebben: `{b:0}` = 0-lijn, `{v:[mm per punt]}` = aansluiting.
  `af` = afschot langs een lijn, `st.hpA/hpB` = afschot tussen twee punten, `st.geo` = ligging luchtfoto (RD). `st.hpLaser` = Laser richten aan (laser boven hpA, X-as op hpB). Live GPS-stip alleen bij een luchtfoto (`gpsOverlay`, groep `#gg`).
- Zijpaneel-volgorde regelt `sideOrder()`: Delen onderaan boven IJking; IJking onderaan zodra geijkt; Palen altijd onderaan.
- **Bewust weggehaald, niet terugbouwen tenzij gevraagd:** afschotplan met driehoeken/laservlakken, laser instellen (opstelplek, beste draaiing, stap voor stap), Rond een punt, Schuin vlak, Tussen 2 lijnen. Afschot rekent de gebruiker zelf uit met afstand en hoogte (staat nog in de git-geschiedenis).
- Testen: in de repo `python3 -m http.server 8765`, dan Playwright op http://localhost:8765, op 1300 px én 412 px (of `devices["Pixel 7"]`).
  Voor PDOK: `proxy: { server: process.env.HTTPS_PROXY, bypass: "localhost,127.0.0.1" }`. Na elke wijziging elk `<script>` door `new Function()` halen als syntaxcheck.
  Controleer dat het zijpaneel niet breder wordt dan zijn kader.
- Groep: `meetmaat:groep` = {url, code, naam} (url leeg = vaste GRP_URL_VAST). Uitnodiging: `installeren.html?groep=<code>` (+ `&web=<link>` alleen bij een eigen script) zet de code in `meetmaat:groep` en een seintje `meetmaat:groepUitnodiging` {code, url, ts}; de app pakt dat op bij starten, `visibilitychange` en `storage` (ouder dan een week: negeren). Groepslink `./?groep=<code>`. Oude `#groep=<base64>` blijft werken. De groepscode staat nooit in de code of de repo.
  De groep is een brievenbus (sturen/ophalen/weghalen per tekening), geen samenvoegen: een nieuw apparaat kan de groep dus niet leegmaken.
- Groepsbeheer (afspraak: `groep/BEHEER-AFSPRAAK.md` in johndeere6110/perceelkaart; voorbeeld: zaaihulp): vaste telefoon-id in `meetmaat:apparaat`, gaat met naam en toestel mee bij elke aanvraag (`grpGet`/`grpPost`). Bij `stuur` is `naam` de naam van de **tekening** en `van` de persoon. Status in `grpStaat` ("" / wacht / kijken / geblokkeerd), teksten in `GRP_STAAT_TXT`. Een fout is nooit een lege groep: niks weghalen.
  Script `groep/apps-script.gs` is een los project: geen `getActiveSpreadsheet`/`getDocumentLock`. Beheer staat pas aan na `beheerInstellen()` (sheet in `SHEET_ID`, niet in de map met tekeningen: die wordt opgeruimd). Slot (`metSlot_`) nooit in elkaar; push en mail altijd buiten het slot en apart in try/catch. **Meldingen doet Meetmaat zelf** (eigen VAPID-sleutel), dus niet via het meldpunt uit de afspraak: MELD_URL/MELD_CODE worden genegeerd.
  Testen met een nagebootst script en verzonnen codes; nooit het echte Google-script aanroepen. De gebruiker plakt een nieuw script zelf in Google: de app moet dus ook met het vorige script blijven werken.
- manifest `id` is "/Meetmaat/": nooit meer veranderen, anders zien telefoons hem als een andere app.
- Eerdere tekeningen: bestand per tekening in IndexedDB `f:<naam>|<grootte>` (laatste 12, `bewaarBestand`), naast `last`. `st._t` = laatst bewerkt, `st._h` = hoogte. Luchtfoto zonder bewaard bestand: `eerderLucht` haalt hem opnieuw op (`luchtTekenen`) en neemt metingen mee via RD (`luchtPending.carry`, `oudKey` wordt opgeruimd).
- DXF: `dxfOpen` (in `openFile`, herkend op inhoud of .dxf) leest lijnen/bogen/polylijnen/cirkels/punten/teksten/blokken, tekent op het canvas (`dxfTeken`, ±1 cm/px binnen `canvasLimits`). `st.calib.dxf` (+ `rd`, `eenheid`, `geraden`); in RD ook `st.geo` (pxScale 1, a 0) zodat GPS/AHN werken. RD gaat voor `$INSUNITS` (staat vaak fout). `st.dxfLucht` = luchtfoto eronder. Vastklikken via `dxfSnapPt` in `snap()`. Bij inzoomen tekent `renderSharp` het zichtbare stuk scherp opnieuw met `dxfSchets` (net als bij PDF); grote tekeningen zijn op het basiscanvas te grof voor de hoogtes. Getest met een echte landmeterstekening (DWG, buiten de app omgezet met `@mlightcad/libredwg-web`); tekeningen van klanten nooit in de repo.
- Onderdelen (DXF/DWG): `dxfBouw` bewaart per lijn/tekst laag (`lg`) en per hoekpunt de hoogte (`vast`: [x, y, z, laag, groep]; z 0 = niet gemeten). `dxfGroepen` maakt groepen (`DXF_GROEP`, NLCS-namen via `dxfLaagNaam`); ondergrond = groot los blok. Canvasmaat hangt af van de héle tekening, ook wat uit staat: niet veranderen, anders verschuiven metingen. Keuzes: `st.dxfUit`, `st.dxfOnd` (uit/grijs/kleur), `st.dxfNul` (0-peil in mm NAP), `st.dxfRel`. Tikken met Schuiven = `dxfTik`/`#dxfbox`. Overgenomen peilpunten en `hpA/hpB` hebben `nap` (mm) en rekenen mee als de 0 verandert (`dxfZetNul`).
- DWG: `dwgNaarDxf` (in `openFile`, herkend aan `AC10xx`) laat `vendor/libredwg/omzetten.js` (module-worker, LibreDWG/GPL) er DXF van maken; daarna gewoon `dxfOpen`. Bewaard en gedeeld wordt de DWG zelf. Pas opgehaald bij de eerste DWG, in eigen cache `meetmaat-dwg-1` (`DWG_CACHE` in sw.js; alleen ophogen als vendor/libredwg verandert). Mislukt het, dan blijft de tekening van nu staan.
- Open ideeën: "Leeg vel op schaal" mag weg als het niet gebruikt wordt.
