/**
 * Collega la biblioteca a un Foglio Google (istruzioni in LEGGIMI.md).
 * In Apps Script servono due file: questo e "Logica" (copia di logica.js).
 */
const PIN = "CAMBIAMI"; // scegli un PIN lungo (almeno 6 caratteri) e non dirlo ai bambini

const TABELLE = ["libri", "prestiti", "commenti"];

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
    const richiesta = JSON.parse(e.postData.contents);
    const db = leggi();
    const eDocente = controllaPin(richiesta.pin);
    const risultato = eseguiAzione(
      db, richiesta.azione, richiesta.dati || {}, eDocente,
      new Date().toISOString(), () => Utilities.getUuid()
    );
    if (richiesta.azione !== "pubblico" && richiesta.azione !== "docente") scrivi(db);
    return rispondi({ risultato });
  } catch (errore) {
    return rispondi({ errore: errore.message });
  } finally {
    lock.releaseLock();
  }
}

/** Dopo 10 PIN sbagliati blocca i tentativi per 10 minuti. */
function controllaPin(pin) {
  if (!pin) return false;
  if (PIN === "CAMBIAMI" || PIN.length < 6) throw new Error("Imposta un PIN di almeno 6 caratteri in Codice.gs.");
  const cache = CacheService.getScriptCache();
  const errori = Number(cache.get("errori") || 0);
  if (errori >= 10) throw new Error("Troppi tentativi: riprova tra 10 minuti.");
  if (pin === PIN) return true;
  cache.put("errori", String(errori + 1), 600);
  return false;
}

function foglio(nome) {
  const file = SpreadsheetApp.getActiveSpreadsheet();
  return file.getSheetByName(nome) || file.insertSheet(nome);
}

// ogni riga contiene un elemento in formato JSON: niente date o formule interpretate da Google
function leggi() {
  const db = {};
  TABELLE.forEach((nome) => {
    const f = foglio(nome);
    const righe = f.getLastRow();
    db[nome] = righe
      ? f.getRange(1, 1, righe, 1).getValues().filter((r) => r[0]).map((r) => JSON.parse(r[0]))
      : [];
  });
  return db;
}

function scrivi(db) {
  TABELLE.forEach((nome) => {
    const f = foglio(nome);
    const valori = db[nome].map((x) => [JSON.stringify(x)]);
    const mancanti = valori.length - f.getMaxRows();
    if (mancanti > 0) f.insertRowsAfter(f.getMaxRows(), mancanti);
    if (valori.length) f.getRange(1, 1, valori.length, 1).setValues(valori);
    const avanzo = f.getLastRow() - valori.length;
    if (avanzo > 0) f.getRange(valori.length + 1, 1, avanzo, 1).clearContent();
  });
}

function rispondi(oggetto) {
  return ContentService.createTextOutput(JSON.stringify(oggetto)).setMimeType(ContentService.MimeType.JSON);
}
