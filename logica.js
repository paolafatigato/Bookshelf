/**
 * REGOLE DELLA BIBLIOTECA
 * Lo stesso file viene usato dal sito e (se colleghi Google) da Apps Script.
 *
 * Stato di un prestito:  richiesto → prestato → restituito   (oppure annullato)
 */
const MAX_RICHIESTE_PER_BAMBINO = 3;

function pulisci(valore, max) {
  return String(valore == null ? "" : valore).replace(/\s+/g, " ").trim().slice(0, max);
}

function chiaveBambino(nome, classe) {
  const n = pulisci(nome, 30).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  const c = pulisci(classe, 10).toLowerCase().replace(/[^a-z0-9]/g, "");
  return n + "|" + c;
}

function eAttivo(prestito) {
  return prestito.stato === "richiesto" || prestito.stato === "prestato";
}

function trova(lista, id) {
  const elemento = lista.find((x) => x.id === id);
  if (!elemento) throw new Error("Elemento non trovato: ricarica la pagina.");
  return elemento;
}

function nuovoPrestito(db, dati, stato, ora, nuovoId) {
  const nome = pulisci(dati.nome, 30);
  const classe = pulisci(dati.classe, 10).toUpperCase();
  const libroId = pulisci(dati.libroId, 60);
  if (!nome || !classe || !libroId) throw new Error("Scrivi nome, classe e libro.");

  const salvato = db.libri.find((l) => l.id === libroId);
  if (salvato && salvato.eliminato) throw new Error("Questo libro non c'è più.");
  const copie = Math.max(1, Number(salvato ? salvato.copie : dati.copie) || 1);
  const attivi = db.prestiti.filter((p) => p.libroId === libroId && eAttivo(p));
  const chiave = chiaveBambino(nome, classe);

  if (attivi.some((p) => chiaveBambino(p.nome, p.classe) === chiave)) {
    throw new Error("Questo libro è già stato richiesto da te.");
  }
  if (attivi.length >= copie) throw new Error("Questo libro al momento non è disponibile.");

  const prestito = {
    id: nuovoId(),
    libroId,
    titolo: pulisci(dati.titolo, 120),
    nome,
    classe,
    stato,
    richiestoIl: ora,
    consegnatoIl: stato === "prestato" ? ora : "",
    restituitoIl: "",
  };
  db.prestiti.push(prestito);
  return prestito;
}

/** Modifica `db` e restituisce la risposta. `eDocente` è già stato controllato. */
function eseguiAzione(db, azione, dati, eDocente, ora, nuovoId) {
  // ---------- azioni dei bambini ----------
  if (azione === "pubblico") {
    const occupati = {};
    db.prestiti.filter(eAttivo).forEach((p) => {
      occupati[p.libroId] = (occupati[p.libroId] || 0) + 1;
    });
    // i bambini non ricevono l'archivio: solo disponibilità e commenti approvati
    const commenti = db.commenti
      .filter((c) => c.approvato)
      .map((c) => ({ libroId: c.libroId, nome: c.nome, testo: c.testo, stelle: c.stelle, data: c.data }));
    return { libri: db.libri, occupati, commenti };
  }

  if (azione === "richiedi") {
    const chiave = chiaveBambino(dati.nome, dati.classe);
    const inAttesa = db.prestiti.filter(
      (p) => p.stato === "richiesto" && chiaveBambino(p.nome, p.classe) === chiave
    );
    if (inAttesa.length >= MAX_RICHIESTE_PER_BAMBINO) {
      throw new Error("Hai già " + inAttesa.length + " richieste in attesa: aspetta i tuoi libri!");
    }
    nuovoPrestito(db, dati, "richiesto", ora, nuovoId);
    return { ok: true };
  }

  if (azione === "commenta") {
    const testo = pulisci(dati.testo, 500);
    if (!testo) throw new Error("Scrivi il tuo commento.");
    const chiave = chiaveBambino(dati.nome, dati.classe);
    const haLetto = db.prestiti.some(
      (p) =>
        p.libroId === dati.libroId &&
        (p.stato === "prestato" || p.stato === "restituito") &&
        chiaveBambino(p.nome, p.classe) === chiave
    );
    if (!haLetto) {
      throw new Error("Puoi commentare un libro dopo averlo ricevuto. Controlla nome e classe.");
    }
    if (db.commenti.filter((c) => !c.approvato).length >= 200) {
      throw new Error("Ci sono troppi commenti in attesa. Riprova più tardi.");
    }
    db.commenti.push({
      id: nuovoId(),
      libroId: pulisci(dati.libroId, 60),
      titolo: pulisci(dati.titolo, 120),
      nome: pulisci(dati.nome, 30),
      classe: pulisci(dati.classe, 10).toUpperCase(),
      testo,
      stelle: Math.min(5, Math.max(1, Math.round(Number(dati.stelle)) || 5)),
      data: ora,
      approvato: false,
    });
    return { ok: true };
  }

  // ---------- azioni dell'insegnante ----------
  if (!eDocente) throw new Error("PIN non corretto.");

  switch (azione) {
    case "docente":
      return db;

    case "registraPrestito":
      // "quando" è il giorno scelto (AAAA-MM-GG); mezzogiorno evita salti di data
      nuovoPrestito(db, dati, "prestato",
        dati.quando ? new Date(dati.quando + "T12:00:00").toISOString() : ora, nuovoId);
      break;

    case "consegna": {
      const p = trova(db.prestiti, dati.id);
      p.stato = "prestato";
      p.consegnatoIl = ora;
      break;
    }
    case "restituito": {
      const p = trova(db.prestiti, dati.id);
      p.stato = "restituito";
      p.restituitoIl = ora;
      break;
    }
    case "annulla":
      trova(db.prestiti, dati.id).stato = "annullato";
      break;

    case "eliminaPrestito":
      db.prestiti = db.prestiti.filter((p) => p.id !== dati.id);
      break;

    case "approvaCommento":
      trova(db.commenti, dati.id).approvato = true;
      break;

    case "eliminaCommento":
      db.commenti = db.commenti.filter((c) => c.id !== dati.id);
      break;

    case "salvaLibro": {
      const l = dati.libro || {};
      const titolo = pulisci(l.titolo, 120);
      if (!titolo) throw new Error("Il titolo è obbligatorio.");
      const copertina = String(l.copertina || "");
      if (copertina.length > 48000) throw new Error("La foto è troppo grande.");
      const libro = {
        id: pulisci(l.id, 60) || "libro-" + nuovoId(),
        titolo,
        autore: pulisci(l.autore, 80),
        scaffale: pulisci(l.scaffale, 60) || "Altri libri",
        genere: pulisci(l.genere, 40),
        editore: pulisci(l.editore, 80),
        donatoDa: pulisci(l.donatoDa, 60),
        livello: pulisci(l.livello, 30),
        cefr: pulisci(l.cefr, 10),
        pagine: Math.min(9999, Math.max(0, Math.round(Number(l.pagine)) || 0)) || "",
        copie: Math.min(99, Math.max(1, Math.round(Number(l.copie)) || 1)),
        descrizione: pulisci(l.descrizione, 600),
        copertina,
      };
      db.libri = db.libri.filter((x) => x.id !== libro.id).concat(libro);
      break;
    }
    case "eliminaLibro":
      db.libri = db.libri.filter((x) => x.id !== dati.id).concat({ id: dati.id, eliminato: true });
      break;

    case "importa": {
      const nuovo = dati.db || {};
      if (![nuovo.libri, nuovo.prestiti, nuovo.commenti].every(Array.isArray)) {
        throw new Error("Questo file non è un backup della biblioteca.");
      }
      db.libri = nuovo.libri;
      db.prestiti = nuovo.prestiti;
      db.commenti = nuovo.commenti;
      break;
    }
    default:
      throw new Error("Azione sconosciuta.");
  }
  return db;
}
