/**
 * Meetmaat groep: tekeningen met metingen naar elkaar sturen.
 * Zet dit script in een Google Apps Script-project en publiceer het als web-app
 * (uitvoeren als: Ik, toegang: Iedereen). Zie HANDLEIDING.md.
 *
 * Scripteigenschap GROEPSCODE: de code die iedereen in de groep invult (wie de code kent, kan sturen en ophalen).
 * De verstuurde tekeningen komen als bestanden in de map "Meetmaat verzonden" in je Google Drive.
 * Na BEWAAR_DAGEN dagen gaan ze vanzelf naar de prullenbak.
 *
 * Toegang per telefoon (groepsbeheer): gaat pas aan als je één keer beheerInstellen() uitvoert. Tot dan werkt alles met
 * alleen de groepscode. Dit script zit niet aan een Google Sheet vast; beheerInstellen() maakt er zelf één in je Drive
 * ("Meetmaat beheer", id in scripteigenschap SHEET_ID) met twee bladen:
 *   apparaten = elke telefoon (app-installatie) die met de groep praat: toegestaan / wacht / geblokkeerd.
 *               Beheren gaat in https://johndeere6110.github.io/groepsbeheer/ (met de BEHEERCODE uit de
 *               scripteigenschappen), of met de hand in de kolom status.
 *   beheer    = de telefoons van de beheerder die een pushmelding krijgen (aangemeld via de beheerapp).
 * Meldingen doet dit script zelf, met een eigen sleutel (VAPID_D en VAPID_PUB: niet aanpassen of weghalen).
 *   MELD_URL en MELD_CODE worden niet gebruikt; staan ze er nog, dan negeert het script ze.
 * Slot: na 10 verkeerde beheercodes binnen een uur is het beheer een uur dicht (fout "dicht", met tot) en komt er een mail.
 */
const BEWAAR_DAGEN = 30;
const APPNAAM = "Meetmaat";
const SITE_URL = "https://johndeere6110.github.io/Meetmaat/";
const BEHEER_URL = "https://johndeere6110.github.io/groepsbeheer/";
const APPBLAD = "apparaten";
const APPKOP = ["apparaat", "naam", "toestel", "status", "eerst gezien", "laatst gezien", "opmerking"];
const BEHBLAD = "beheer";
const BEHKOP = ["endpoint", "p256dh", "auth", "sinds", "laatste push"];
const DAG = 864e5;
const OVERGANG_DAGEN = 14;   // zo lang na beheerInstellen() worden onbekende telefoons vanzelf toegestaan (wie al meedeed)
const STATUSSEN = ["toegestaan", "wacht", "geblokkeerd"];

// Gaat er iets mis (slot bezet, sheet even niet bereikbaar), dan krijgt de app een nette fout en nooit gegevens.
function doGet(e) {
  try { return get_((e && e.parameter) || {}); } catch (err) { return json_({ ok: false, fout: "server" }); }
}
function doPost(e) {
  let o = null;
  try { o = JSON.parse(e.postData.contents); } catch (err) {}
  if (!o || typeof o !== "object") return json_({ ok: false, fout: "onleesbaar" });
  try { return o.beheer != null ? beheer_(o) : post_(o); } catch (err) { return json_({ ok: false, fout: "server" }); }
}

function get_(p) {
  // Beheerapp: ?beheer=<beheercode>&berichten=<sinds> geeft de berichten van na dat moment (voor de pushmelding)
  if (p.beheer != null) {
    const bt = beheerToegang_(p.beheer);
    if (bt.fout) return json_({ ok: false, fout: bt.fout, tot: bt.tot });
    return json_({ ok: true, berichten: berichtenSinds_(Number(p.berichten) || 0) });
  }
  if (!codeOk_(p.code)) return json_({ ok: false, fout: "code" });
  const t = toegang_({ apparaat: p.apparaat, naam: p.naam || p.wie, toestel: p.toestel }, false);
  if (t.fout) return json_({ ok: false, fout: t.fout });
  if (p.a === "lijst") {
    if (p.wie && !t.alleenKijken) lid_(p.wie);
    const uit = { ok: true, lijst: lijst_(), leden: leden_() };
    if (t.alleenKijken) uit.alleenKijken = true;
    return json_(uit);
  }
  if (p.a === "haal") {
    const f = bestand_(p.id);
    if (!f) return json_({ ok: false, fout: "weg" });
    return ContentService.createTextOutput(f.getBlob().getDataAsString()).setMimeType(ContentService.MimeType.TEXT);
  }
  return json_({ ok: true, naam: "Meetmaat groep" });
}

function post_(o) {
  if (!codeOk_(o.code)) return json_({ ok: false, fout: "code" });
  // Let op: bij "stuur" is o.naam de naam van de TEKENING; wie het is staat dan in o.van
  const t = toegang_({ apparaat: o.apparaat, naam: o.a === "stuur" ? o.van : o.naam, toestel: o.toestel }, true);
  if (t.fout) return json_({ ok: false, fout: t.fout });
  if (o.a === "stuur") {
    if (!o.data) return json_({ ok: false, fout: "leeg" });
    if (o.van) lid_(o.van);
    const meta = { van: tekst_(o.van), naar: tekst_(o.naar) || "iedereen", naam: tekst_(o.naam), metingen: +o.metingen || 0, tijd: Date.now() };
    const naam = (meta.naam || "tekening").replace(/[\\/:*?"<>|]+/g, "_") + " (van " + (meta.van || "?") + ").meetmaat";
    const f = map_().createFile(Utilities.newBlob(o.data, "application/json", naam));
    f.setDescription(JSON.stringify(meta));
    opruimen_();
    return json_({ ok: true, id: f.getId() });
  }
  if (o.a === "weg") {
    const f = bestand_(o.id);
    if (f) f.setTrashed(true);
    return json_({ ok: true });
  }
  return json_({ ok: false, fout: "onbekend" });
}

// Alle verstuurde tekeningen (nieuwste eerst), zonder de tekening zelf
function lijst_() {
  const uit = [], it = map_().getFiles(), grens = Date.now() - BEWAAR_DAGEN * 864e5;
  while (it.hasNext()) {
    const f = it.next();
    let m = {};
    try { m = JSON.parse(f.getDescription() || "{}"); } catch (err) {}
    if (!m.tijd || m.tijd < grens) continue;
    uit.push({ id: f.getId(), van: m.van || "", naar: m.naar || "iedereen", naam: m.naam || f.getName(), metingen: m.metingen || 0, tijd: m.tijd, grootte: f.getSize() });
  }
  return uit.sort((a, b) => b.tijd - a.tijd);
}

// Leden van de groep: iedereen die de app met de groep opent (naam + laatst gezien), max. 1 jaar oud
function lid_(naam) {
  naam = tekst_(naam).trim(); if (!naam) return;
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(5000);
    const p = PropertiesService.getScriptProperties();
    let l = {}; try { l = JSON.parse(p.getProperty("LEDEN") || "{}"); } catch (err) {}
    const sleutel = Object.keys(l).find(k => k.toLowerCase() === naam.toLowerCase()) || naam;
    if (sleutel !== naam) delete l[sleutel];
    l[naam] = Date.now();
    const grens = Date.now() - 365 * 864e5;
    Object.keys(l).forEach(k => { if (l[k] < grens) delete l[k]; });
    p.setProperty("LEDEN", JSON.stringify(l));
  } catch (err) {} finally { try { lock.releaseLock(); } catch (e) {} }
}
function leden_() {
  let l = {}; try { l = JSON.parse(PropertiesService.getScriptProperties().getProperty("LEDEN") || "{}"); } catch (err) {}
  return Object.keys(l).sort((a, b) => a.localeCompare(b, "nl"));
}

function opruimen_() {
  const it = map_().getFiles(), grens = Date.now() - BEWAAR_DAGEN * 864e5;
  while (it.hasNext()) { const f = it.next(); if (f.getLastUpdated().getTime() < grens) f.setTrashed(true); }
}

// Alleen bestanden uit de eigen map, niet iets anders uit je Drive
function bestand_(id) {
  if (!id) return null;
  try {
    const f = DriveApp.getFileById(String(id)), mapId = map_().getId(), ouders = f.getParents();
    while (ouders.hasNext()) if (ouders.next().getId() === mapId) return f.isTrashed() ? null : f;
  } catch (err) {}
  return null;
}

function map_() {
  const p = PropertiesService.getScriptProperties(), id = p.getProperty("MAP_ID");
  if (id) { try { const m = DriveApp.getFolderById(id); if (!m.isTrashed()) return m; } catch (err) {} }
  const m = DriveApp.createFolder("Meetmaat verzonden");
  p.setProperty("MAP_ID", m.getId());
  return m;
}

function codeOk_(code) {
  const c = PropertiesService.getScriptProperties().getProperty("GROEPSCODE");
  return !!c && String(code || "").trim() === String(c).trim();
}
const tekst_ = v => String(v == null ? "" : v).slice(0, 120);
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

// Eén keer handmatig uitvoeren in de editor (kies "test" en klik Uitvoeren): vraagt toestemming en maakt de map
function test() { Logger.log("Map: " + map_().getUrl() + " · code ingesteld: " + !!PropertiesService.getScriptProperties().getProperty("GROEPSCODE")); }

// ---------- Groepsbeheer: hulpjes ----------
function props_() { return PropertiesService.getScriptProperties(); }
// Eén tegelijk. Niet in elkaar gebruiken: het slot wordt aan het eind losgelaten.
function metSlot_(fn) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try { return fn(); }
  finally { try { SpreadsheetApp.flush(); } catch (err) {} lock.releaseLock(); }   // eerst echt wegschrijven, dan pas de volgende
}
// Staat het beheer aan? OVERGANG_TOT telt mee: raakt SHEET_ID kwijt, dan gaat de groep niet stiekem weer open voor iedereen.
function beheerAan_() { return !!(props_().getProperty("SHEET_ID") || props_().getProperty("OVERGANG_TOT")); }
function sheet_() { return SpreadsheetApp.openById(props_().getProperty("SHEET_ID")); }
function blad_(naam, kop, ss) {
  ss = ss || sheet_();
  let sh = ss.getSheetByName(naam);
  if (!sh) { sh = ss.insertSheet(naam); sh.appendRow(kop); sh.setFrozenRows(1); }
  return sh;
}
function appBlad_() { return blad_(APPBLAD, APPKOP); }
function behBlad_() { return blad_(BEHBLAD, BEHKOP); }
// Tekst van buiten in een cel: nooit als formule of getal (een ' ervoor maakt er tekst van)
function cel_(v) { v = String(v == null ? "" : v); return v && !/^[a-z]/i.test(v) ? "'" + v : v; }
function lees_(v) { return String(v == null ? "" : v).replace(/^'/, ""); }
function status_(v) { v = String(v).trim().toLowerCase(); return STATUSSEN.indexOf(v) >= 0 ? v : "wacht"; }
function tijd_(v) { return v instanceof Date ? v.getTime() : 0; }
function nieuwStand_() { return props_().getProperty("NIEUW") === "kijken" ? "kijken" : "wacht"; }
function overgangTot_() { return Number(props_().getProperty("OVERGANG_TOT") || 0); }
function mailAan_() { return props_().getProperty("MAIL") !== "nee"; }

// ---------- Toegang per telefoon ----------
// Controleert (en onthoudt) de telefoon. Geeft { fout } (wacht / geblokkeerd / kijken), { alleenKijken: true } of {}.
// Melden gebeurt ná het slot, zodat een trage push of mail de andere telefoons niet laat wachten.
function toegang_(info, schrijven) {
  if (!beheerAan_()) return {};                      // beheerInstellen() nog niet uitgevoerd: alleen de groepscode telt
  const t = metSlot_(function () { return telefoon_(info, schrijven); });
  if (t.meld) meldNieuw_(t.meld);
  return t;
}
function telefoon_(info, schrijven) {
  const id = String(info.apparaat || "").trim().slice(0, 60), naam = String(info.naam || "").trim().slice(0, 40), toestel = String(info.toestel || "").trim().slice(0, 60);
  const nu = Date.now(), overgang = nu < overgangTot_();
  if (!id) return overgang ? {} : { fout: "wacht" }; // oude app-versie zonder apparaat-id: alleen tijdens de overgang
  const sh = appBlad_(), v = sh.getDataRange().getValues();
  let rij = 0, status, meld = null;
  for (let i = 1; i < v.length; i++) if (lees_(v[i][0]) === id) { rij = i + 1; break; }
  if (!rij) {
    status = overgang ? "toegestaan" : "wacht";
    sh.appendRow([cel_(id), cel_(naam), cel_(toestel), status, new Date(nu), new Date(nu), overgang ? "vanzelf toegestaan (overgang)" : ""]);
    const wat = overgang ? "vanzelf toegestaan (overgangstijd)" : nieuwStand_() === "kijken" ? "mag alleen kijken tot jij hem toestaat" : "wacht op jouw goedkeuring";
    meld = (naam || "Iemand zonder naam") + (toestel ? " (" + toestel + ")" : "") + ": " + wat + ".";
    try { bericht_(APPNAAM + ": nieuwe telefoon", meld, APPNAAM); } catch (err) {}
  } else {
    const r = v[rij - 1], oudN = lees_(r[1]), oudT = lees_(r[2]);
    status = status_(r[3]);
    if ((naam && naam !== oudN) || (toestel && toestel !== oudT) || nu - tijd_(r[5]) > 10 * 60000) {
      sh.getRange(rij, 2, 1, 2).setValues([[cel_(naam || oudN), cel_(toestel || oudT)]]);
      sh.getRange(rij, 6).setValue(new Date(nu));
    }
  }
  const uit = status === "toegestaan" ? {}
    : status === "geblokkeerd" ? { fout: "geblokkeerd" }
    : nieuwStand_() !== "kijken" ? { fout: "wacht" }
    : schrijven ? { fout: "kijken" } : { alleenKijken: true };
  if (meld) uit.meld = meld;
  return uit;
}
// Nieuwe telefoon: push en mail los van elkaar. Mislukt de een, dan gaat de ander door; geen van beide houdt de app tegen.
function meldNieuw_(tekst) {
  try { pushBeheer_(); } catch (err) {}
  try {
    if (mailAan_()) MailApp.sendEmail(Session.getEffectiveUser().getEmail(), APPNAAM + ": nieuwe telefoon in de groep", tekst + "\n\nToestaan of blokkeren: " + BEHEER_URL);
  } catch (err) {}
}

// ---------- Beheer (de beheerapp, met de BEHEERCODE) ----------
function beheerOk_(c) {
  const b = String(props_().getProperty("BEHEERCODE") || "").trim(), g = String(props_().getProperty("GROEPSCODE") || "").trim();
  return b.length >= 6 && String(c || "").trim() === b && b !== g;
}
// Na SLOT_POGINGEN verkeerde codes binnen een uur is het beheer een uur dicht, ook met de goede code. De app werkt gewoon door.
const SLOT_POGINGEN = 10, SLOT_MS = 3600000;
function slotDicht_() { const t = Number(props_().getProperty("BEHEER_DICHT_TOT") || 0); return t > Date.now() ? t : 0; }
function beheerToegang_(c) {
  let dicht = slotDicht_();
  if (dicht) return { fout: "dicht", tot: dicht };
  if (beheerOk_(c)) return {};
  if (!props_().getProperty("BEHEERCODE")) return { fout: "geenbeheercode" };
  const uit = metSlot_(function () {                 // tellen binnen het slot, anders tellen gelijktijdige pogingen niet mee
    dicht = slotDicht_();
    if (dicht) return { fout: "dicht", tot: dicht };
    const p = props_(), nu = Date.now();
    let f = {}; try { f = JSON.parse(p.getProperty("BEHEER_FOUT") || "{}") || {}; } catch (err) {}
    if (!f.t0 || nu - f.t0 > SLOT_MS) f = { t0: nu, n: 0 };
    f.n++;
    if (f.n < SLOT_POGINGEN) { p.setProperty("BEHEER_FOUT", JSON.stringify(f)); return { fout: "beheercode" }; }
    p.setProperty("BEHEER_DICHT_TOT", String(nu + SLOT_MS)); p.deleteProperty("BEHEER_FOUT");
    return { fout: "dicht", tot: nu + SLOT_MS, netDicht: true };
  });
  if (uit.netDicht) try {
    MailApp.sendEmail(Session.getEffectiveUser().getEmail(), APPNAAM + "-groep: beheer een uur dicht",
      SLOT_POGINGEN + " keer een verkeerde beheercode binnen een uur. Het beheer is tot " + Utilities.formatDate(new Date(uit.tot), "Europe/Amsterdam", "HH:mm") +
      " dicht (ook met de goede code). Was jij dat niet, verander dan de BEHEERCODE in de scripteigenschappen.");
  } catch (err) {}
  return uit;
}
// Acties: lijst (standaard), zet {apparaat, status}, weg {apparaat}, instelling {nieuw, mail}, overgangStop,
// abonnement {abonnement}, afmelden {endpoint}, test. Antwoord altijd de lijst.
function beheer_(b) {
  const bt = beheerToegang_(b.beheer);
  if (bt.fout) return json_({ ok: false, fout: bt.fout, tot: bt.tot });
  if (!beheerAan_()) return json_({ ok: false, fout: "nietingesteld" });   // eerst beheerInstellen() uitvoeren
  const actie = String(b.actie || "lijst"), a = b.abonnement || {};
  if (actie === "abonnement" && !/^https:\/\//.test(String(a.endpoint || ""))) return json_({ ok: false, fout: "abonnement" });
  metSlot_(function () {
    const p = props_();
    if (actie === "zet" || actie === "weg") {
      const sh = appBlad_(), v = sh.getDataRange().getValues(), id = String(b.apparaat || "");
      if (id) for (let i = v.length - 1; i >= 1; i--) if (lees_(v[i][0]) === id) {
        if (actie === "weg") sh.deleteRow(i + 1);
        else if (STATUSSEN.indexOf(b.status) >= 0) sh.getRange(i + 1, 4).setValue(b.status);
      }
    } else if (actie === "instelling") {
      if (b.nieuw === "wacht" || b.nieuw === "kijken") p.setProperty("NIEUW", b.nieuw);
      if (b.mail === "ja" || b.mail === "nee") p.setProperty("MAIL", b.mail);
    } else if (actie === "overgangStop") {
      p.setProperty("OVERGANG_TOT", String(Date.now() - 1));
    } else if (actie === "abonnement") {
      const k = a.keys || {};
      abonnementWeg_([String(a.endpoint)]);
      behBlad_().appendRow([String(a.endpoint), cel_(k.p256dh), cel_(k.auth), new Date(), ""]);
    } else if (actie === "afmelden") {
      if (b.endpoint) abonnementWeg_([String(b.endpoint)]);
    } else if (actie === "test") {
      bericht_(APPNAAM + ": testmelding", "De meldingen van " + APPNAAM + " werken.", APPNAAM);
    }
  });
  if (actie === "test") try { pushBeheer_(); } catch (err) {}
  return metSlot_(function () {
    const v = appBlad_().getDataRange().getValues(), bs = behBlad_().getDataRange().getValues(), apparaten = [];
    for (let i = 1; i < v.length; i++) {
      const r = v[i]; if (!lees_(r[0])) continue;
      apparaten.push({ apparaat: lees_(r[0]), naam: lees_(r[1]), toestel: lees_(r[2]), status: status_(r[3]),
        eerst: tijd_(r[4]), laatst: tijd_(r[5]), opmerking: lees_(r[6]), namen: 0 });
    }
    const aangemeld = !!b.endpoint && bs.some(function (r, i) { return i > 0 && String(r[0]) === String(b.endpoint); });
    return json_({ ok: true, apparaten: apparaten, nieuw: nieuwStand_(), mail: mailAan_(), overgangTot: overgangTot_(), nu: Date.now(),
      vapid: vapid_().pub, aangemeld: aangemeld });
  });
}
function abonnementWeg_(endpoints) {
  const sh = behBlad_(), v = sh.getDataRange().getValues();
  for (let i = v.length - 1; i >= 1; i--) if (endpoints.indexOf(String(v[i][0])) >= 0) sh.deleteRow(i + 1);
}
// Eén keer met de hand uitvoeren (kies "beheerInstellen" en klik Uitvoeren): maakt de sheet met de bladen apparaten en
// beheer, start de overgang en maakt de sleutel voor de meldingen. Nog een keer uitvoeren kan geen kwaad: wat er is blijft staan.
function beheerInstellen() {
  map_();
  metSlot_(function () {
    const p = props_(), id = p.getProperty("SHEET_ID");
    let ss;
    if (id) {
      try { ss = SpreadsheetApp.openById(id); }
      catch (err) { throw new Error("De sheet \"Meetmaat beheer\" is niet te openen. Probeer het zo nog eens. Is hij echt weg, haal dan de scripteigenschap SHEET_ID weg en voer beheerInstellen opnieuw uit (dan moet je iedereen opnieuw toestaan)."); }
      const f = DriveApp.getFileById(id); if (f.isTrashed()) f.setTrashed(false);
    } else {
      // Bewust niet in de map "Meetmaat verzonden": die wordt na BEWAAR_DAGEN dagen opgeruimd
      ss = SpreadsheetApp.create("Meetmaat beheer");
      const sh = ss.getSheets()[0];
      sh.setName(APPBLAD); sh.appendRow(APPKOP); sh.setFrozenRows(1);
    }
    blad_(APPBLAD, APPKOP, ss); blad_(BEHBLAD, BEHKOP, ss);
    // Samen in één keer: zo staat het beheer nooit half aan
    const zet = { SHEET_ID: ss.getId() };
    if (!p.getProperty("OVERGANG_TOT")) zet.OVERGANG_TOT = String(Date.now() + OVERGANG_DAGEN * DAG);
    p.setProperties(zet);
    vapid_();
    Logger.log("Sheet: " + ss.getUrl());
  });
  // Toestemming voor mail en externe verzoeken (pushmeldingen) alvast vragen
  try { MailApp.getRemainingDailyQuota(); } catch (err) {}
  try { UrlFetchApp.fetch(SITE_URL, { muteHttpExceptions: true }); } catch (err) {}
  const b = String(props_().getProperty("BEHEERCODE") || "").trim();
  Logger.log(!b ? "Let op: zet nog een BEHEERCODE in de scripteigenschappen." : !beheerOk_(b) ? "Let op: de BEHEERCODE moet minstens 6 tekens zijn en anders dan de GROEPSCODE." : "Klaar. Zet nu een nieuwe versie online (Implementaties beheren).");
}

// ---------- Berichten en pushmelding naar de beheerder ----------
// De push zelf is leeg; de beheerapp haalt de tekst op met ?beheer=. Laatste 20, max. 7 dagen (een eigenschap mag max. 9 kB zijn).
function bericht_(titel, tekst, app) {
  const p = props_(), nu = Date.now();
  let l = []; try { l = JSON.parse(p.getProperty("BERICHTEN") || "[]"); } catch (err) {}
  l.push({ id: "b" + nu + Math.floor(Math.random() * 1000), t: nu, titel: titel, tekst: tekst, app: app || "" });
  l = l.filter(function (x) { return nu - x.t < 7 * DAG; }).slice(-20);
  while (l.length > 1 && utf8_(JSON.stringify(l)).length > 8500) l.shift();
  p.setProperty("BERICHTEN", JSON.stringify(l));
}
function berichtenSinds_(sinds) {
  let l = []; try { l = JSON.parse(props_().getProperty("BERICHTEN") || "[]"); } catch (err) {}
  return l.filter(function (b) { return b.t > sinds; });
}
// Lege push naar alle telefoons in blad beheer (buiten het slot). Verlopen abonnementen (404/410) worden opgeruimd.
function pushBeheer_() {
  const doelen = behBlad_().getDataRange().getValues().slice(1).map(function (r) { return String(r[0]); }).filter(function (u) { return /^https:\/\//.test(u); });
  if (!doelen.length || !props_().getProperty("VAPID_PUB")) return;
  const sl = vapid_(), jwt = {};
  const codes = UrlFetchApp.fetchAll(doelen.map(function (url) {
    const aud = url.match(/^https:\/\/[^\/]+/)[0];
    jwt[aud] = jwt[aud] || vapidJwt_(aud, sl);
    return { url: url, method: "post", payload: "", muteHttpExceptions: true,
      headers: { Authorization: "vapid t=" + jwt[aud] + ", k=" + sl.pub, TTL: "86400", Urgency: "high" } };
  })).map(function (r) { return r.getResponseCode(); });
  metSlot_(function () {
    const sh = behBlad_(), v = sh.getDataRange().getValues();
    for (let i = v.length - 1; i >= 1; i--) {
      const c = codes[doelen.indexOf(String(v[i][0]))];
      if (c >= 200 && c < 300) sh.getRange(i + 1, 5).setValue(new Date());
      else if (c === 404 || c === 410) sh.deleteRow(i + 1);
    }
  });
}

// ---------- VAPID: ECDSA P-256 (ES256) met BigInt; k volgens RFC 6979 (HMAC-SHA256), dus geen toevalsgetal nodig ----------
const B0 = BigInt(0), B1 = BigInt(1), B2 = BigInt(2), B3 = BigInt(3);
const EC_P = BigInt('0xffffffff00000001000000000000000000000000ffffffffffffffffffffffff');
const EC_N = BigInt('0xffffffff00000000ffffffffffffffffbce6faada7179e84f3b9cac2fc632551');
const EC_A = EC_P - B3;
const EC_G = [BigInt('0x6b17d1f2e12c4247f8bce6e563a440f277037d812deb33a0f4a13945d898c296'), BigInt('0x4fe342e2fe1a7f9b8ee7eb4a7c0f9e162bce33576b315ececbb6406837bf51f5')];
function ecMod_(a, m) { const r = a % m; return r < B0 ? r + m : r; }
function ecInv_(a, m) {
  let lm = B1, hm = B0, low = ecMod_(a, m), high = m;
  while (low > B1) { const q = high / low, nm = hm - lm * q, nw = high - low * q; hm = lm; high = low; lm = nm; low = nw; }
  return ecMod_(lm, m);
}
function ecAdd_(p, q) {
  if (!p) return q; if (!q) return p;
  let l;
  if (p[0] === q[0]) {
    if (ecMod_(p[1] + q[1], EC_P) === B0) return null;
    l = ecMod_(B3 * p[0] * p[0] + EC_A, EC_P) * ecInv_(B2 * p[1], EC_P);
  } else l = ecMod_(q[1] - p[1], EC_P) * ecInv_(q[0] - p[0], EC_P);
  l = ecMod_(l, EC_P);
  const x = ecMod_(l * l - p[0] - q[0], EC_P);
  return [x, ecMod_(l * (p[0] - x) - p[1], EC_P)];
}
function ecMul_(k, p) { let r = null, a = p; while (k > B0) { if (k & B1) r = ecAdd_(r, a); a = ecAdd_(a, a); k >>= B1; } return r; }
function ub_(b) { return b.map(function (x) { return x & 255; }); }
function sb_(b) { return b.map(function (x) { return x > 127 ? x - 256 : x; }); }
function bigVan_(b) { let h = ''; b.forEach(function (x) { h += (x & 255).toString(16).padStart(2, '0'); }); return BigInt('0x' + (h || '0')); }
function bytesVan_(n, len) { const h = n.toString(16).padStart(len * 2, '0'), r = []; for (let i = 0; i < len; i++) r.push(parseInt(h.substr(i * 2, 2), 16)); return r; }
function sha256_(b) { return ub_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, sb_(b))); }
function hmac_(key, data) { return ub_(Utilities.computeHmacSha256Signature(sb_(data), sb_(key))); }
function utf8_(s) { return ub_(Utilities.newBlob(String(s)).getBytes()); }
function b64u_(b) { return Utilities.base64EncodeWebSafe(sb_(b)).replace(/=+$/, ''); }
function ecdsaTeken_(d, bericht) {
  const z = bigVan_(sha256_(bericht)), x = bytesVan_(d, 32), h = bytesVan_(ecMod_(z, EC_N), 32);
  let V = [], K = [];
  for (let i = 0; i < 32; i++) { V.push(1); K.push(0); }
  K = hmac_(K, V.concat([0], x, h)); V = hmac_(K, V);
  K = hmac_(K, V.concat([1], x, h)); V = hmac_(K, V);
  for (;;) {
    V = hmac_(K, V);
    const k = bigVan_(V);
    if (k > B0 && k < EC_N) {
      const r = ecMod_(ecMul_(k, EC_G)[0], EC_N);
      if (r !== B0) { const s = ecMod_(ecInv_(k, EC_N) * (z + r * d), EC_N); if (s !== B0) return bytesVan_(r, 32).concat(bytesVan_(s, 32)); }
    }
    K = hmac_(K, V.concat([0])); V = hmac_(K, V);
  }
}
// Eigen sleutelpaar, gemaakt door beheerInstellen() (scripteigenschappen VAPID_D en VAPID_PUB). Niet veranderen: dan moet
// de beheerder de meldingen opnieuw aanzetten. Geen eigen slot: LockService.getDocumentLock() geeft niks terug in een los
// script. Een nieuwe sleutel wordt alleen gemaakt vanuit beheerInstellen() en beheer_(), en die hebben het scriptslot al.
function vapid_() {
  const p = props_();
  let d = p.getProperty("VAPID_D"), pub = p.getProperty("VAPID_PUB");
  if (!d || !pub) {
    const zaad = utf8_([Utilities.getUuid(), Utilities.getUuid(), Utilities.getUuid(), Date.now(), Math.random(), Math.random()].join("|"));
    const dn = ecMod_(bigVan_(sha256_(zaad)), EC_N - B1) + B1, Q = ecMul_(dn, EC_G);
    d = dn.toString(16); pub = b64u_([4].concat(bytesVan_(Q[0], 32), bytesVan_(Q[1], 32)));
    p.setProperties({ VAPID_D: d, VAPID_PUB: pub });
  }
  return { d: BigInt("0x" + d), pub: pub };
}
function vapidJwt_(aud, sl) {
  const kop = b64u_(utf8_(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const inh = b64u_(utf8_(JSON.stringify({ aud: aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: SITE_URL })));
  return kop + '.' + inh + '.' + b64u_(ecdsaTeken_(sl.d, utf8_(kop + '.' + inh)));
}
