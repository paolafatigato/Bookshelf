/**
 * Dati su Firebase.
 *   libri/{id}        catalogo modificato dall'insegnante   (tutti leggono)
 *   pubblico/stato    quante copie sono fuori, senza nomi   (tutti leggono)
 *   privato/archivio  chi ha preso i libri e quando         (solo insegnante)
 * Chi può fare cosa è deciso dal server con le regole in firestore.rules.
 */
const Archivio = (() => {
  const SDK = "https://www.gstatic.com/firebasejs/12.16.0/";
  let fb; // funzioni di Firebase, caricate una volta sola
  let auth;
  let db;

  const pronto = (async () => {
    const [app, autenticazione, firestore] = await Promise.all(
      ["app", "auth", "firestore"].map((m) => import(`${SDK}firebase-${m}.js`))
    );
    fb = { ...autenticazione, ...firestore };
    const applicazione = app.initializeApp(CONFIG.FIREBASE);
    auth = fb.getAuth(applicazione);
    db = fb.getFirestore(applicazione);
    await auth.authStateReady();
  })();
  pronto.catch(() => {}); // l'errore viene mostrato da chi usa `pronto`

  const creaId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const rifArchivio = () => fb.doc(db, "privato", "archivio");

  const leggiLibri = async () =>
    (await fb.getDocs(fb.collection(db, "libri"))).docs.map((d) => d.data());

  const completa = (libri, archivio) => ({
    libri,
    prestiti: archivio?.prestiti || [],
    commenti: archivio?.commenti || [],
  });

  async function leggiPubblico() {
    const [libri, situazione] = await Promise.all([
      leggiLibri(),
      fb.getDoc(fb.doc(db, "pubblico", "stato")),
    ]);
    return { libri, occupati: situazione.data()?.occupati || {} };
  }

  async function leggiTutto() {
    const [libri, archivio] = await Promise.all([leggiLibri(), fb.getDoc(rifArchivio())]);
    return completa(libri, archivio.data());
  }

  /** Applica un'azione dell'insegnante e salva solo ciò che serve. */
  async function modifica(azione, dati) {
    const libri = await leggiLibri();
    return fb.runTransaction(db, async (t) => {
      const vecchio = completa([...libri], (await t.get(rifArchivio())).data());
      const prima = new Set(vecchio.libri);
      const nuovo = eseguiAzione(vecchio, azione, dati, true, new Date().toISOString(), creaId);

      t.set(rifArchivio(), { prestiti: nuovo.prestiti, commenti: nuovo.commenti });
      const { occupati } = eseguiAzione(nuovo, "pubblico", {}, false);
      t.set(fb.doc(db, "pubblico", "stato"), { occupati });

      // un libro modificato è un oggetto nuovo: gli altri non si riscrivono
      nuovo.libri.filter((l) => !prima.has(l)).forEach((l) => t.set(fb.doc(db, "libri", l.id), l));
      const rimasti = new Set(nuovo.libri.map((l) => l.id));
      libri.filter((l) => !rimasti.has(l.id)).forEach((l) => t.delete(fb.doc(db, "libri", l.id)));
      return nuovo;
    });
  }

  function spiega(errore) {
    const messaggi = {
      "permission-denied": "Questo account può solo guardare i libri.",
      "unavailable": "Non riesco a collegarmi alla biblioteca. Controlla internet e riprova.",
      "auth/popup-closed-by-user": "Accesso annullato.",
      "auth/cancelled-popup-request": "Accesso annullato.",
      "auth/popup-blocked": "Il browser ha bloccato la finestra di accesso: consenti i popup e riprova.",
      "auth/unauthorized-domain": "Questo indirizzo non è autorizzato in Firebase (vedi LEGGIMI).",
    };
    if (!errore.code) return errore; // errori della biblioteca, già in italiano
    return new Error(messaggi[errore.code] || `Errore di Firebase: ${errore.code}`);
  }

  async function esegui(lavoro) {
    try {
      await pronto;
    } catch (e) {
      throw new Error("Non riesco a collegarmi alla biblioteca. Controlla internet e ricarica la pagina.");
    }
    try {
      return await lavoro();
    } catch (e) {
      throw spiega(e);
    }
  }

  return {
    chiama(azione, dati = {}) {
      return esegui(() => {
        if (azione === "pubblico") return leggiPubblico();
        if (azione === "docente") return leggiTutto();
        return modifica(azione, dati);
      });
    },

    /** Accede con Google e restituisce l'archivio, solo se l'account è quello dell'insegnante. */
    entra() {
      return esegui(async () => {
        if (!auth.currentUser) {
          const google = new fb.GoogleAuthProvider();
          google.setCustomParameters({ prompt: "select_account" });
          await fb.signInWithPopup(auth, google);
        }
        try {
          return await leggiTutto();
        } catch (e) {
          if (e.code === "permission-denied") await fb.signOut(auth);
          throw e;
        }
      });
    },

    esci() {
      return esegui(() => fb.signOut(auth));
    },
  };
})();
