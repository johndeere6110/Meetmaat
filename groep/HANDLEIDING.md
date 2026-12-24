# Meetmaat groep instellen (Google)

Met de groep stuur je een tekening met alle metingen naar iemand anders (of naar iedereen) in Meetmaat zelf:
geen WhatsApp of bestanden zoeken. De tekeningen komen in een map in **jouw** Google Drive; een klein script
regelt het sturen en ophalen. Eenmalig instellen, ongeveer een kwartier.

## 1. Script maken
1. Log in bij Google, het liefst met een apart account voor de groep (bv. `meetmaat.groep@gmail.com`).
   Je eigen account mag ook.
2. Ga naar [script.google.com](https://script.google.com) → **Nieuw project**. Geef het een naam, bv. **Meetmaat groep**.
3. Haal de voorbeeldtekst weg en plak de inhoud van [`apps-script.gs`](apps-script.gs). Klik op opslaan (schijfje).
4. Links: **Projectinstellingen** (tandwiel) → onderaan **Scripteigenschappen** → **Scripteigenschap toevoegen**:
   - Eigenschap: `GROEPSCODE`
   - Waarde: een code die je zelf verzint, bv. `bouwploeg-andy-26`. Niet te kort: wie de code kent, kan sturen en ophalen
     (tot je het groepsbeheer aanzet, zie verderop).

## 2. Toestemming geven
1. Terug naar de **Editor** (`< >` links). Kies bovenaan de functie **test** en klik **Uitvoeren**.
2. Google vraagt toestemming: kies je account → *Geavanceerd* → *Ga naar Meetmaat groep (onveilig)* → *Toestaan*.
   (Google waarschuwt omdat het een eigen script is. Het script werkt alleen in de map "Meetmaat verzonden" en, als je het
   groepsbeheer aanzet, in de sheet "Meetmaat beheer" die het zelf maakt.)
3. In je Google Drive staat nu de map **Meetmaat verzonden**.

## 3. Publiceren als web-app
1. Rechtsboven **Implementeren → Nieuwe implementatie**.
2. Type (tandwiel): **Web-app**.
3. Uitvoeren als: **Ik**. Wie heeft toegang: **Iedereen**.
4. **Implementeren** en kopieer de **URL van de web-app** (eindigt op `/exec`).

## 4. In Meetmaat
De web-app van de eigen groep staat vast in de app. Iedereen vult alleen de **groepscode** en zijn **naam** in.
1. Open Meetmaat → zijkolom **Delen** → groepscode en je naam → **Opslaan**.
   (Een andere groep met een eigen script: open *Andere groep* en plak daar de web-app-URL.)
2. Collega's uitnodigen: **Instellingen → App doorsturen**. Die link installeert Meetmaat én zet de groep erin; bij het
   eerste openen vraagt de app alleen de naam. Heeft iemand Meetmaat al: **Groepslink doorsturen**.

## Gebruik
- **Versturen:** tekening open, zijkolom **Delen** → kies naar wie (of *iedereen*) → **Versturen**.
- **Ophalen:** bij de ander staat in **Delen** de tekening onder *Voor jou*. Tik **Openen**: de tekening staat er
  met alle metingen. Nieuwe tekeningen zie je ook in een melding als je Meetmaat opent.
- Na 30 dagen gaan verstuurde tekeningen vanzelf naar de prullenbak van je Drive (aan te passen bovenin het script).

## Groepsbeheer: wie mag meedoen (eenmalig instellen)
Het script kent elke telefoon. Nieuwe telefoons sta je zelf toe in de **beheerapp**:
[johndeere6110.github.io/groepsbeheer](https://johndeere6110.github.io/groepsbeheer/). Zolang je stap 3 niet doet, werkt
alles zoals altijd: wie de groepscode kent, doet mee.

1. **Nieuw script plakken.** Open het script op [script.google.com](https://script.google.com), vervang alles door de nieuwe
   [`apps-script.gs`](apps-script.gs) en sla op.
2. **Scripteigenschap toevoegen** (Projectinstellingen → Scripteigenschappen):
   - `BEHEERCODE`: een eigen code van minstens 6 tekens, **niet** gelijk aan de groepscode. Houd hem voor jezelf.
   - `MELD_URL` en `MELD_CODE` zijn **niet nodig**: Meetmaat doet zijn meldingen zelf, los van de Perceelkaart. Staan ze er
     nog, dan negeert het script ze (weghalen mag).
3. **`beheerInstellen` uitvoeren.** Kies bovenaan in de editor de functie `beheerInstellen` en klik **Uitvoeren**.
   **Google vraagt opnieuw toestemming**, omdat het script nu ook een sheet maakt, mailt en externe verzoeken doet (de
   pushmeldingen): kies je account → *Geavanceerd* → *Ga naar Meetmaat groep (onveilig)* → vink alles aan → *Toestaan*.
   Bij *Uitvoeringslogboek* staat daarna "Klaar", of wat er nog mist.
   In je Drive staat nu de sheet **Meetmaat beheer** met de bladen **apparaten** en **beheer**. Laat hem staan, en zet hem
   **niet** in de map *Meetmaat verzonden*: die wordt na 30 dagen opgeruimd.
   Nog een keer uitvoeren kan geen kwaad: telefoons, statussen, overgang en sleutel blijven staan.
4. **Nieuwe versie online zetten:** **Implementeren → Implementaties beheren** → potloodje → Versie: **Nieuwe versie** →
   **Implementeren**. Zo blijft de link hetzelfde. Doe dit meteen na stap 3: de 14 dagen lopen vanaf stap 3.
5. **In de beheerapp:** **+ Groep** → **Meetmaat** (het adres staat er al) → de beheercode van Meetmaat.
6. **Meldingen aanzetten:** kies de groep Meetmaat → **Meldingen aan**, en daarna **Testmelding**. Doe dit op elke telefoon
   waarop je meldingen wilt.

Hoe het daarna werkt:
- **Eerste 14 dagen (overgang):** iedereen die Meetmaat opent wordt vanzelf toegestaan en komt in de lijst. De oude
  ledenlijst had alleen namen, geen telefoons, dus de lijst begint leeg. Je krijgt per telefoon een melding. Kijk de lijst na;
  eerder stoppen kan met *Overgang stoppen*.
- **Daarna** komt een nieuwe telefoon op **wacht**: hij krijgt niks (ook geen namen) en kan niks sturen, tot jij hem toestaat.
  Zet je in de beheerapp *alvast kijken* aan, dan ziet hij de lijst en kan hij tekeningen openen, maar niet sturen of weghalen.
- **Geblokkeerd:** krijgt en stuurt niks meer. Wat er al op die telefoon staat, blijft daar staan.
- Wie Meetmaat na de overgang nog nooit had geopend, of nog een oude versie van de app heeft, moet de app even openen
  en wachten tot jij hem toestaat.
- Meetmaat opnieuw geïnstalleerd, gegevens gewist of een andere browser: dat telt als een nieuwe telefoon. Haal de oude dan weg.
- **Meldingen** bij een nieuwe telefoon: push (op de telefoons van stap 6) en mail (uit te zetten in de beheerapp). Mislukt de
  een, dan komt de ander toch.
- Na **10 verkeerde beheercodes** binnen een uur is het beheer een uur dicht, ook met de goede code, en krijg je een mail. De
  app zelf werkt gewoon door.
- De status kun je ook met de hand typen in blad **apparaten** (`toegestaan`, `wacht` of `geblokkeerd`).
- Laat de scripteigenschappen `SHEET_ID`, `OVERGANG_TOT`, `VAPID_D` en `VAPID_PUB` staan. Is de sheet echt weg, haal dan alleen
  `SHEET_ID` weg en voer `beheerInstellen` opnieuw uit; na de overgang moet je dan iedereen opnieuw toestaan.

## Script bijwerken (nieuwe versie van Meetmaat)
Soms krijgt het script iets nieuws (bijvoorbeeld de ledenlijst bij *Naar*). Zo werk je het bij, de link blijft hetzelfde:
1. Open het script op [script.google.com](https://script.google.com), selecteer alle tekst en plak de nieuwe inhoud van
   [`apps-script.gs`](apps-script.gs). Opslaan.
2. **Implementeren → Implementaties beheren** → potloodje → Versie: **Nieuwe versie** → **Implementeren**.

## Beheer
- De tekeningen staan in de map **Meetmaat verzonden** in je Drive. Weghalen mag gewoon.
- **Script aangepast?** Implementeren → *Implementaties beheren* → potloodje → Versie: *Nieuwe versie* → Implementeren.
  Zo blijft de URL hetzelfde.
- **Code veranderen:** pas `GROEPSCODE` aan bij de scripteigenschappen en stuur iedereen een nieuwe groepslink.
- Ruimte: een gratis Google-account heeft 15 GB; een tekening is meestal 1 tot 10 MB.
