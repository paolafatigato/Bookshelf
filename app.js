const $ = (sel, radice = document) => radice.querySelector(sel);

const stato = {
  pubblico: { libri: [], occupati: {} },
  db: null,          // archivio completo (solo insegnante)
  divisione: "tutti", // come sono divisi gli scaffali (vedi DIVISIONI)
  aperto: null,      // libro tolto dallo scaffale: { id, girato }
  scheda: "prestiti",
  filtroArchivio: "",
};

// "Italiano" non è un livello CEFR: serve per mettere i libri in italiano prima di tutti
const LIVELLI_CEFR = ["Italiano", "Pre-A1", "A1", "A1+", "A2", "A2+", "B1", "B1+", "B2", "B2+", "C1", "C2"];

// livelli che per ora stanno sullo stesso ripiano (i libri sono pochi)
const RIPIANI_CEFR = { "Pre-A1": "A1 e Pre-A1", "A1": "A1 e Pre-A1", "A1+": "A1 e Pre-A1", "A2": "A2 e A2+", "A2+": "A2 e A2+" };

// tinte chiare scelte in libri.js: sopra ci va la scritta scura
const TINTE_CHIARE = ["mustard", "lime", "sky", "aqua", "salmon", "lilac", "rose-white"];

// colori delle copertine disegnate: [sfondo, testo]
const TINTE = [
  ["--pal-coral", "--pal-white"],
  ["--pal-purple", "--pal-white"],
  ["--pal-sky", "--pal-night"],
  ["--pal-mustard", "--pal-night"],
  ["--pal-green", "--pal-night"],
  ["--pal-magenta", "--pal-white"],
  ["--pal-blue", "--pal-white"],
  ["--pal-aqua", "--pal-forest"],
  ["--pal-lilac-light", "--pal-night"],
  ["--pal-salmon", "--pal-night"],
];

/* ---------------- utilità ---------------- */

/** Crea un elemento. I testi entrano sempre come testo, mai come HTML. */
function el(tag, props = {}, ...figli) {
  const nodo = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === "class") nodo.className = v;
    else if (k.startsWith("on")) nodo.addEventListener(k.slice(2), v);
    else if (k in nodo && k !== "list") nodo[k] = v; // "list" si può impostare solo come attributo
    else nodo.setAttribute(k, v);
  }
  nodo.append(...figli.flat().filter((f) => f !== null && f !== undefined && f !== false));
  return nodo;
}

const bottone = (testo, onclick, classe = "") =>
  el("button", { type: "button", class: "btn " + classe, onclick }, testo);

const campo = (etichetta, controllo) => el("label", { class: "campo" }, el("span", {}, etichetta), controllo);

const data = (iso) => (iso ? new Date(iso).toLocaleDateString("it-IT") : "—");

let timerMessaggio;
function messaggio(testo, errore = false) {
  const box = $("#messaggio");
  // se la finestra è aperta, il messaggio deve stare sopra di essa
  ($("#finestra").open ? $("#finestra") : document.body).append(box);
  box.textContent = testo;
  box.className = "messaggio visibile" + (errore ? " errore" : "");
  clearTimeout(timerMessaggio);
  timerMessaggio = setTimeout(() => (box.className = "messaggio"), 5000);
}

/** Esegue un'operazione bloccando il bottone e mostrando gli errori. */
async function prova(lavoro, pulsante) {
  if (pulsante) pulsante.disabled = true;
  try {
    await lavoro();
  } catch (e) {
    messaggio(e.message, true);
  } finally {
    if (pulsante) pulsante.disabled = false;
  }
}

/** Catalogo = libri di partenza + modifiche fatte dall'insegnante. */
function catalogo() {
  const sorgente = stato.db ? stato.db.libri : stato.pubblico.libri;
  const mappa = new Map(LIBRI_INIZIALI.map((l) => [l.id, l]));
  // i dati salvati vincono; quelli mai salvati (come la tinta) restano quelli di partenza
  sorgente.forEach((l) => mappa.set(l.id, { ...mappa.get(l.id), ...l }));
  return [...mappa.values()].filter((l) => !l.eliminato);
}

function liberi(libro) {
  return Math.max(0, (libro.copie || 1) - (stato.pubblico.occupati[libro.id] || 0));
}

/** Numero ricavato dall'id: ogni libro ha sempre lo stesso colore e la stessa misura. */
const impronta = (libro) => [...libro.id].reduce((s, c) => s + c.charCodeAt(0), 0);

function colori(libro) {
  const [sfondo, testo] = libro.tinta
    ? ["--pal-" + libro.tinta, TINTE_CHIARE.includes(libro.tinta) ? "--pal-night" : "--pal-white"]
    : TINTE[impronta(libro) % TINTE.length];
  return `--sfondo:var(${sfondo});--testo:var(${testo})`;
}

function copertina(libro, alCaricamento) {
  const disegnata = () =>
    el("div", { class: "copertina disegnata", style: colori(libro) },
      el("strong", {}, libro.titolo),
      el("small", {}, libro.autore || ""),
      libro.cefr || libro.livello ? el("em", {}, libro.cefr || libro.livello) : null
    );
  if (!libro.copertina) return disegnata();
  const img = el("img", { class: "copertina", src: libro.copertina, alt: "Copertina di " + libro.titolo, loading: "lazy" });
  img.addEventListener("error", () => img.replaceWith(disegnata()));
  if (alCaricamento) img.addEventListener("load", () => alCaricamento(img));
  return img;
}

/* ---------------- libreria dei bambini ---------------- */

/** Più pagine, dorso un po' più spesso (ma mai così sottile da non leggersi). */
const spessore = (libro) => (libro.pagine ? Math.round(34 + Math.min(Number(libro.pagine), 320) * 0.13) : 48);

/** La scritta sul dorso più grande che fa stare tutto il titolo, anche su più righe. */
function carattereDorso(titolo, altezza, largo) {
  let f = 18;
  // 0.46 = larghezza media di una lettera rispetto alla grandezza del carattere
  while (f > 11 && Math.ceil((titolo.length * 0.46 * f) / (altezza - 60)) > Math.floor((largo - 6) / (f * 1.05))) f--;
  return f;
}

/** Un libro in 3D: sullo scaffale mostra il dorso, poi la copertina e infine il retro. */
function volume(libro) {
  const n = impronta(libro);
  const faccia = (classe, ...figli) => el("span", { class: "faccia " + classe }, ...figli);
  const a = 250 + (n % 5) * 10;
  const s = spessore(libro);
  const nodo = el("button", {
      type: "button",
      class: "libro" + (liberi(libro) ? "" : " occupato"),
      style: `${colori(libro)};--a:${a};--s:${s};--f:${carattereDorso(libro.titolo, a, s)}`,
      "data-id": libro.id,
      title: libro.titolo + (libro.adulti ? " (per adulti)" : "") + (liberi(libro) ? "" : " (in prestito)"),
      onclick: (e) => cliccaLibro(libro.id, e.pointerType === "mouse"),
      onpointermove: (e) => { if (e.pointerType === "mouse") sfioraLibro(libro.id); },
      onpointerleave: () => annullaSfioro(),
    },
    el("span", { class: "volume" },
      faccia("dorso",
        el("span", { class: "dorso-titolo" }, libro.titolo),
        libro.adulti ? el("span", { class: "segnalino", "aria-hidden": "true" }, "⚠️") : null,
        liberi(libro) ? null : el("span", { class: "segnalino", "aria-hidden": "true" }, "⏳")
      ),
      // il libro prende le proporzioni della foto, così la copertina si vede tutta
      faccia("fronte", copertina(libro, (img) => nodo.style.setProperty("--r", img.naturalWidth / img.naturalHeight))),
      faccia("quarta",
        el("span", { class: "trama" },
          el("strong", {}, libro.titolo),
          libro.adulti ? el("b", { class: "per-adulti" }, "⚠️ For adults") : null,
          libro.cefr || libro.pagine
            ? el("small", {}, [libro.cefr && (libro.cefr === "Italiano" ? libro.cefr : "CEFR " + libro.cefr), libro.pagine && libro.pagine + " pages"].filter(Boolean).join(" · "))
            : null,
          el("span", {}, libro.descrizione || "No summary for this book yet.")
        )
      ),
      faccia("taglio"),
      faccia("sopra")
    )
  );
  return nodo;
}

let sfioro = null; // attesa prima di girare il libro sotto il mouse: { id, timer }

function annullaSfioro() {
  clearTimeout(sfioro?.timer);
  sfioro = null;
}

/** Il mouse si ferma su un libro: si gira e mostra la copertina. */
function sfioraLibro(id) {
  // con la scheda aperta non cambia nulla
  if (stato.aperto?.girato || stato.aperto?.id === id) return annullaSfioro();
  if (sfioro?.id === id) return;
  annullaSfioro();
  // la breve attesa evita che si girino tutti i libri quando il mouse passa veloce
  sfioro = {
    id,
    timer: setTimeout(() => {
      sfioro = null;
      stato.aperto = { id, girato: false };
      mostraLibroAperto();
    }, 250),
  };
}

/**
 * Con il mouse: un clic mostra retro e scheda, un altro torna alla copertina.
 * Con dito o tastiera: il primo clic mostra la copertina, il secondo il retro.
 */
function cliccaLibro(id, conMouse) {
  annullaSfioro();
  if (stato.aperto?.id === id) stato.aperto.girato = !stato.aperto.girato;
  else if (conMouse) stato.aperto = { id, girato: true };
  else stato.aperto = { id, girato: false };
  mostraLibroAperto();
  if (stato.aperto.girato) apriPannello(catalogo().find((l) => l.id === id));
  else chiudiPannello();
  // aspetta che il libro abbia finito di girarsi prima di centrarlo
  setTimeout(centraLibro, 650);
}

/** Mette ogni libro nella posizione giusta: di dorso, di copertina o sul retro. */
function mostraLibroAperto() {
  document.querySelectorAll(".libro").forEach((nodo) => {
    const aperto = stato.aperto?.id === nodo.dataset.id;
    const girato = aperto && stato.aperto.girato;
    nodo.classList.toggle("aperto", aperto);
    nodo.classList.toggle("girato", girato);
    nodo.setAttribute("aria-expanded", String(aperto));
    const prossimo = !aperto ? "guarda la copertina" : girato ? "torna alla copertina" : "gira e leggi la trama";
    nodo.setAttribute("aria-label", `${nodo.title}: ${prossimo}`);
  });
}

function centraLibro() {
  $(".libro.aperto")?.scrollIntoView({
    behavior: "smooth",
    inline: "center",
    block: matchMedia("(max-width: 900px)").matches && stato.aperto.girato ? "start" : "nearest",
  });
}

/** Rimette il libro sullo scaffale. */
function riponi() {
  const nodo = $(".libro.aperto");
  const avevaFocus = $("#scheda-laterale").contains(document.activeElement);
  stato.aperto = null;
  mostraLibroAperto();
  chiudiPannello();
  if (avevaFocus) nodo?.focus();
}

/** Libri della stessa famiglia: la raccolta o, se non ce l'hanno, l'autore. */
const famiglia = (l) => (l.scaffale && l.scaffale !== "Altri libri" ? l.scaffale : l.autore || l.titolo);
const livello = (l) => LIVELLI_CEFR.indexOf(l.cefr);

/**
 * Modi di dividere gli scaffali. Per aggiungerne uno basta una riga:
 * `gruppo` dice su quale ripiano va il libro, `mancante` raccoglie quelli senza dato.
 */
const DIVISIONI = {
  tutti:    {
    nome: "Tutti insieme",
    gruppo: () => "Tutti i libri",
    // vicini per famiglia, poi per titolo, poi dal livello più facile
    confronta: (a, b) =>
      famiglia(a).localeCompare(famiglia(b), "it") ||
      a.titolo.localeCompare(b.titolo, "it", { numeric: true }) ||
      livello(a) - livello(b),
  },
  genere:   { nome: "Genere", gruppo: (l) => l.genere, mancante: "Genere non indicato" },
  livello:  {
    nome: "Livello CEFR",
    gruppo: (l) => RIPIANI_CEFR[l.cefr] || l.cefr,
    confronta: (a, b) => livello(a) - livello(b), // dentro il ripiano, dal più facile
    gruppiInOrdine: true, // anche i gruppi vanno per livello, non in ordine alfabetico
    mancante: "Livello non indicato",
  },
  raccolta: { nome: "Raccolta", gruppo: (l) => l.scaffale, mancante: "Altri libri" },
  autore:   { nome: "Autore", gruppo: (l) => l.autore, mancante: "Autore non indicato" },
  editore:  { nome: "Editore", gruppo: (l) => l.editore, mancante: "Editore non indicato" },
};

/** Restituisce [[nome del ripiano, libri]], in ordine alfabetico e con i "non indicati" in fondo. */
function raggruppa(libri) {
  const { gruppo, mancante, confronta, gruppiInOrdine } = DIVISIONI[stato.divisione];
  const gruppi = new Map(); // chiave minuscola: "Fantasy" e "fantasy" vanno insieme
  libri.forEach((l) => {
    const nome = (gruppo(l) || "").trim() || mancante;
    const chiave = nome.toLowerCase();
    if (!gruppi.has(chiave)) gruppi.set(chiave, [nome, []]);
    gruppi.get(chiave)[1].push(l);
  });
  if (confronta) gruppi.forEach(([, lista]) => lista.sort(confronta));
  return [...gruppi.values()].sort(([a, libriA], [b, libriB]) =>
    (a === mancante) - (b === mancante) ||
    (gruppiInOrdine ? confronta(libriA[0], libriB[0]) : 0) ||
    a.localeCompare(b, "it", { numeric: true }));
}

/** Larghezza degli scaffali a scheda chiusa (come `main` in stile.css). */
const larghezzaScaffali = () => Math.min(1150, document.documentElement.clientWidth) - 32;

/** Mette più gruppi sullo stesso ripiano finché ci stanno; i gruppi grandi restano da soli. */
function disponi(gruppi) {
  const scala = matchMedia("(max-width: 640px)").matches ? 0.82 : 1;
  const posto = larghezzaScaffali() - 220; // margini e spazio per un libro aperto
  const ripiani = [];
  let occupato = 0;
  gruppi.forEach(([nome, libri], i) => {
    const dorsi = libri.reduce((somma, l) => somma + spessore(l) * scala + 3, 0);
    const largo = Math.max(dorsi, nome.length * 9 + 30); // l'etichetta può essere più larga dei libri
    if (!ripiani.length || occupato + 40 + largo > posto) {
      ripiani.push([]);
      occupato = largo;
    } else occupato += 40 + largo; // 40 = fermalibro e spazi
    ripiani[ripiani.length - 1].push({ nome, libri, tinta: TINTE[i % TINTE.length] });
  });
  return ripiani;
}

/** Un'asse di legno con uno o più gruppi di libri, separati da un fermalibro. */
function ripiano(gruppi) {
  const conTarghette = stato.divisione !== "tutti";
  const fila = el("div", { class: "ripiano", "data-nome": gruppi.map((g) => g.nome).join("|") },
    gruppi.flatMap(({ nome, libri, tinta }, i) => [
      i ? el("span", { class: "fermalibro", "aria-hidden": "true" }) : null,
      el("div", { class: "gruppo" + (conTarghette ? "" : " senza-targhetta") },
        el("div", { class: "fila-libri" }, libri.map(volume)),
        conTarghette
          ? el("h2", { class: "targhetta", style: `--sfondo:var(${tinta[0]});--testo:var(${tinta[1]})` }, nome)
          : null
      ),
    ]));
  const freccia = (verso, simbolo, etichetta) =>
    el("button", {
      type: "button",
      class: "freccia " + (verso < 0 ? "indietro" : "avanti"),
      hidden: true,
      "aria-label": etichetta,
      onclick: () => fila.scrollBy({ left: verso * fila.clientWidth * 0.8, behavior: "smooth" }),
    }, simbolo);
  const indietro = freccia(-1, "‹", "Libri precedenti");
  const avanti = freccia(1, "›", "Altri libri");
  const aggiorna = () => {
    indietro.hidden = fila.scrollLeft < 2;
    avanti.hidden = fila.scrollLeft > fila.scrollWidth - fila.clientWidth - 2;
  };
  fila.addEventListener("scroll", aggiorna, { passive: true });
  fila.addEventListener("transitionend", aggiorna); // un libro aperto occupa più spazio
  new ResizeObserver(aggiorna).observe(fila);
  const scorrimento = el("div", { class: "scorrimento" }, fila, indietro, avanti);
  // il mouse esce dallo scaffale: il libro solo sfiorato torna al suo posto
  scorrimento.addEventListener("pointerleave", (e) => {
    if (e.pointerType !== "mouse") return;
    annullaSfioro();
    if (stato.aperto && !stato.aperto.girato && fila.querySelector(".libro.aperto")) riponi();
  });
  return scorrimento;
}

function disegnaLibreria() {
  $("#divisioni").replaceChildren(
    ...Object.entries(DIVISIONI).map(([chiave, d]) =>
      el("button", {
        type: "button",
        class: "chip" + (chiave === stato.divisione ? " attivo" : ""),
        "aria-pressed": String(chiave === stato.divisione),
        onclick: () => {
          stato.divisione = chiave;
          riponi();
          disegnaLibreria();
          $("#divisioni .attivo").focus();
        },
      }, d.nome)
    )
  );

  const q = $("#cerca").value.trim().toLowerCase();
  const soloLiberi = $("#solo-liberi").checked;
  const visibili = catalogo().filter((l) =>
    (!soloLiberi || liberi(l) > 0) &&
    [l.titolo, l.autore, l.editore, l.livello, l.cefr, l.genere, l.scaffale].join(" ").toLowerCase().includes(q)
  );

  const sezioni = disponi(raggruppa(visibili)).map((gruppi) =>
    el("section", { class: "scaffale" }, ripiano(gruppi)));

  // ridisegnando, ogni ripiano resta dove era stato fatto scorrere
  const posizioni = new Map(
    [...document.querySelectorAll(".ripiano")].map((r) => [r.dataset.nome, r.scrollLeft]));

  $("#scaffali").replaceChildren(
    ...(sezioni.length ? sezioni : [el("p", { class: "vuoto" }, "Nessun libro trovato 🔍")])
  );

  // se il libro aperto è stato filtrato via, si chiude anche la sua scheda
  if (stato.aperto && !visibili.some((l) => l.id === stato.aperto.id)) riponi();
  mostraLibroAperto();
  document.querySelectorAll(".ripiano").forEach((r) => (r.scrollLeft = posizioni.get(r.dataset.nome) || 0));
}

function apriFinestra(...contenuto) {
  $("#finestra-corpo").replaceChildren(...contenuto);
  if (!$("#finestra").open) $("#finestra").showModal();
  $("#finestra").scrollTop = 0;
}

function modulo(figli, alSalva) {
  const form = el("form", { class: "modulo" }, figli);
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const dati = Object.fromEntries(new FormData(form));
    prova(() => alSalva(dati, form), e.submitter);
  });
  return form;
}

function chiudiPannello() {
  $("#scheda-laterale").classList.remove("visibile");
  $("#scheda-laterale").inert = true;
  document.body.classList.remove("con-scheda");
}

function riempiPannello(...contenuto) {
  const pannello = $("#scheda-laterale");
  $("#scheda-corpo").replaceChildren(...contenuto.filter(Boolean));
  pannello.classList.add("visibile");
  pannello.inert = false;
  pannello.scrollTop = 0;
  document.body.classList.add("con-scheda");
}

/** Il tastino "i" accanto al livello CEFR apre e chiude una breve spiegazione. */
function infoCefr() {
  const spiegazione = el("div", { class: "info-cefr", id: "info-cefr", hidden: true },
    el("p", {}, "Il CEFR è la scala europea che dice quanto conosci una lingua: A1 e A2 (principiante), B1 e B2 (intermedio), C1 e C2 (esperto)."),
    el("p", {}, "In inglese, di solito:"),
    el("ul", {},
      el("li", {}, "1ª media: A1"),
      el("li", {}, "2ª media: tra A1 e A2"),
      el("li", {}, "3ª media: A2")
    ),
    el("p", {}, "Sono valori indicativi: ognuno ha il suo ritmo!")
  );
  const tasto = el("button", {
    type: "button",
    class: "tasto-info",
    "aria-label": "Che cos'è il livello CEFR?",
    "aria-expanded": "false",
    "aria-controls": "info-cefr",
    onclick: () => {
      spiegazione.hidden = !spiegazione.hidden;
      tasto.setAttribute("aria-expanded", String(!spiegazione.hidden));
    },
  }, "i");
  return { tasto, spiegazione };
}

function apriPannello(libro) {
  const cefr = infoCefr();
  const caratteristiche = [
    ["Genere", libro.genere],
    ["Raccolta", libro.scaffale],
    ["Editore / collana", libro.editore],
    ["Livello CEFR", libro.cefr || "non indicato", cefr.tasto],
    ["Pagine", libro.pagine || "non indicato"],
    ["Livello collana", libro.livello],
    ["Copie libere", `${liberi(libro)} di ${libro.copie || 1}`],
  ].filter(([, valore]) => valore);

  riempiPannello(
    el("header", { class: "scheda-testata", style: colori(libro) },
      copertina(libro),
      el("div", {},
        el("h2", {}, libro.titolo),
        el("p", { class: "autore" }, libro.autore || ""),
        el("span", { class: "etichetta " + (liberi(libro) ? "si" : "no") }, liberi(libro) ? "Disponibile" : "In prestito")
      )
    ),
    libro.adulti ? el("p", { class: "per-adulti" }, "⚠️ Libro per adulti: contiene temi e scene forti.") : null,
    el("dl", { class: "caratteristiche" },
      caratteristiche.map(([nome, valore, extra]) => el("div", {}, el("dt", {}, nome, extra), el("dd", {}, valore)))),
    cefr.spiegazione
  );
}

async function aggiornaPubblico() {
  stato.pubblico = await Archivio.chiama("pubblico");
  disegnaLibreria();
}

/* ---------------- area insegnante ---------------- */

async function accedi() {
  stato.db = await Archivio.entra();
  mostraVista(true);
}

function mostraVista(docente) {
  riponi();
  $("#vista-libreria").hidden = docente;
  $("#vista-docente").hidden = !docente;
  $("#btn-area").textContent = docente ? "📚 Torna alla libreria" : "🔑 Area insegnante";
  if (docente) {
    disegnaDocente();
  } else {
    stato.db = null;
    prova(aggiornaPubblico);
  }
}

function azione(nome, dati, pulsante, conferma) {
  if (conferma && !confirm(conferma)) return;
  return prova(async () => {
    stato.db = await Archivio.chiama(nome, dati);
    disegnaDocente();
  }, pulsante);
}

function tabella(intestazioni, righe, vuoto) {
  if (!righe.length) return el("p", { class: "vuoto" }, vuoto);
  return el("div", { class: "scorri" },
    el("table", {},
      el("thead", {}, el("tr", {}, intestazioni.map((t) => el("th", {}, t)))),
      el("tbody", {},
        righe.map((celle) =>
          el("tr", {}, celle.map((c, i) => el("td", { "data-etichetta": intestazioni[i] }, c)))))
    )
  );
}

const titoloDi = (p) => (catalogo().find((l) => l.id === p.libroId) || p).titolo;

const SCHEDE = {
  prestiti: {
    nome: "📖 In prestito",
    conta: () => stato.db.prestiti.filter((p) => p.stato === "prestato").length,
    disegna: () => {
      const libri = catalogo().sort((a, b) => a.titolo.localeCompare(b.titolo));
      return [
        el("h2", {}, "Chi ha i libri adesso"),
        tabella(
          ["Nome", "Classe", "Libro", "Preso il", "Giorni", ""],
          stato.db.prestiti
            .filter((p) => p.stato === "prestato")
            .sort((a, b) => a.consegnatoIl.localeCompare(b.consegnatoIl))
            .map((p) => [
              p.nome, p.classe, titoloDi(p), data(p.consegnatoIl),
              String(Math.floor((Date.now() - new Date(p.consegnatoIl)) / 86400000)),
              bottone("↩️ Restituito", (e) => azione("restituito", { id: p.id }, e.currentTarget), "btn-verde"),
            ]),
          "Tutti i libri sono a casa. 🏠"
        ),
        el("h3", {}, "✍️ Segna un prestito"),
        modulo(
          [
            campo("Libro", el("select", { name: "libroId", required: true },
              libri.map((l) => el("option", { value: l.id },
                [l.titolo, l.editore, l.livello, l.cefr].filter(Boolean).join(" · "))))),
            campo("Nome", el("input", { name: "nome", required: true, maxLength: 30 })),
            campo("Classe", el("input", { name: "classe", required: true, maxLength: 10 })),
            campo("Preso il", el("input", { name: "quando", type: "date", required: true, defaultValue: oggi(), max: oggi() })),
            el("button", { type: "submit", class: "btn" }, "Aggiungi"),
          ],
          async (dati) => {
            const l = libri.find((x) => x.id === dati.libroId);
            stato.db = await Archivio.chiama("registraPrestito", { ...dati, titolo: l.titolo, copie: l.copie });
            disegnaDocente();
            messaggio("Prestito segnato.");
          }
        ),
      ];
    },
  },

  archivio: {
    nome: "🗂️ Archivio",
    disegna: () => {
      const contenitore = el("div");
      const riempi = () => {
        const q = stato.filtroArchivio.toLowerCase();
        contenitore.replaceChildren(
          tabella(
            ["Nome", "Classe", "Libro", "Stato", "Preso il", "Restituito", ""],
            [...stato.db.prestiti]
              .reverse()
              .filter((p) => [p.nome, p.classe, titoloDi(p), p.stato].join(" ").toLowerCase().includes(q))
              .map((p) => [
                p.nome, p.classe, titoloDi(p),
                el("span", { class: "etichetta " + p.stato }, p.stato),
                data(p.consegnatoIl), data(p.restituitoIl),
                bottone("🗑️", (e) => azione("eliminaPrestito", { id: p.id }, e.currentTarget, "Cancellare questa riga dall'archivio?"), "btn-chiaro"),
              ]),
            "Nessun prestito trovato."
          )
        );
      };
      riempi();
      return [
        el("h2", {}, "Tutti i prestiti"),
        el("div", { class: "barra" },
          el("input", {
            type: "search", value: stato.filtroArchivio, placeholder: "Cerca nome, classe, libro…",
            "aria-label": "Cerca nell'archivio",
            oninput: (e) => { stato.filtroArchivio = e.target.value; riempi(); },
          }),
          bottone("⬇️ Scarica per Excel", scaricaCsv, "btn-viola")
        ),
        contenitore,
        el("h3", {}, "💾 Copia di sicurezza"),
        el("div", { class: "barra" },
          bottone("Scarica backup", () =>
            scarica(`biblioteca-backup-${oggi()}.json`, JSON.stringify(stato.db), "application/json"), "btn-chiaro"),
          el("label", { class: "btn btn-chiaro" }, "Ripristina backup",
            el("input", { type: "file", accept: ".json", hidden: true, onchange: ripristina }))
        ),
      ];
    },
  },

  libri: {
    nome: "📚 Libri",
    disegna: () => [
      el("div", { class: "barra" }, el("h2", {}, "Il mio catalogo"), bottone("➕ Aggiungi un libro", () => moduloLibro())),
      tabella(
        ["Copertina", "Titolo", "Genere", "Raccolta", "Editore / livello", "CEFR", "Pagine", "Copie", ""],
        catalogo().map((l) => [
          copertina(l), l.titolo, l.genere || "—", l.scaffale, [l.editore, l.livello].filter(Boolean).join(" · ") || "—", l.cefr || "—", String(l.pagine || "—"), String(l.copie),
          el("div", { class: "azioni" },
            bottone("✏️ Modifica", () => moduloLibro(l), "btn-chiaro"),
            bottone("🗑️", (e) => azione("eliminaLibro", { id: l.id }, e.currentTarget, `Togliere “${l.titolo}” dalla libreria?`), "btn-chiaro")
          ),
        ]),
        "Nessun libro: aggiungi il primo!"
      ),
    ],
  },
};

function disegnaDocente() {
  $("#schede").replaceChildren(
    ...Object.entries(SCHEDE).map(([chiave, s]) => {
      const n = s.conta ? s.conta() : 0;
      return el("button", {
        type: "button",
        class: "chip" + (chiave === stato.scheda ? " attivo" : ""),
        onclick: () => { stato.scheda = chiave; disegnaDocente(); },
      }, s.nome, n ? el("b", { class: "pallino" }, String(n)) : null);
    }),
    bottone("🔄 Aggiorna", (e) => azione("docente", {}, e.currentTarget), "btn-chiaro"),
    bottone("🚪 Esci", (e) => prova(async () => {
      await Archivio.esci();
      mostraVista(false);
    }, e.currentTarget), "btn-chiaro")
  );
  $("#pannello").replaceChildren(...SCHEDE[stato.scheda].disegna().flat());
}

/** Riduce la foto, così pesa poco e si carica in fretta. */
async function riduciFoto(file) {
  let immagine;
  try {
    immagine = await createImageBitmap(file);
  } catch (e) {
    throw new Error("Non riesco a leggere questa foto: salvala in JPG o PNG.");
  }
  const tela = document.createElement("canvas");
  for (let altezza = 520; altezza >= 200; altezza -= 80) {
    const scala = Math.min(1, altezza / immagine.height);
    tela.width = Math.round(immagine.width * scala);
    tela.height = Math.round(immagine.height * scala);
    tela.getContext("2d").drawImage(immagine, 0, 0, tela.width, tela.height);
    for (const qualita of [0.82, 0.7, 0.55]) {
      const url = tela.toDataURL("image/jpeg", qualita);
      if (url.length <= 47000) return url;
    }
  }
  throw new Error("La foto è troppo grande: prova a ritagliarla.");
}

function moduloLibro(libro = {}) {
  let foto = libro.copertina || "";
  const anteprima = el("div", { class: "anteprima" });
  const mostra = () =>
    anteprima.replaceChildren(foto ? el("img", { class: "copertina", src: foto, alt: "Anteprima" }) : "Nessuna foto");
  mostra();

  const testo = (name, etichetta, extra = {}) =>
    campo(etichetta, el("input", { name, value: libro[name] ?? "", ...extra }));
  // suggerimenti con i valori già usati, per non scrivere lo stesso genere in due modi
  const suggerimenti = (id, chiave) =>
    el("datalist", { id }, [...new Set(catalogo().map((l) => l[chiave]).filter(Boolean))]
      .map((v) => el("option", { value: v })));

  apriFinestra(
    modulo(
      [
        el("h2", {}, libro.id ? "Modifica libro" : "Nuovo libro"),
        campo("📷 Foto della copertina", el("input", {
          type: "file", accept: "image/*",
          onchange: (e) => prova(async () => {
            if (!e.target.files[0]) return;
            foto = await riduciFoto(e.target.files[0]);
            mostra();
          }),
        })),
        anteprima,
        testo("titolo", "Titolo", { required: true, maxLength: 120 }),
        testo("autore", "Autore", { maxLength: 80 }),
        testo("genere", "Genere", { maxLength: 40, placeholder: "es. Fantasy", list: "lista-generi" }),
        suggerimenti("lista-generi", "genere"),
        testo("scaffale", "Raccolta / serie", { maxLength: 60, placeholder: "es. Shakespeare", list: "lista-scaffali" }),
        suggerimenti("lista-scaffali", "scaffale"),
        testo("editore", "Editore / collana", { maxLength: 80 }),
        testo("livello", "Livello della collana", { maxLength: 30, placeholder: "es. Level 2", list: "lista-livelli" }),
        suggerimenti("lista-livelli", "livello"),
        campo("Livello CEFR", el("select", { name: "cefr" },
          ["", ...LIVELLI_CEFR].map((v) => el("option", { value: v, selected: v === (libro.cefr || "") }, v || "non indicato")))),
        testo("pagine", "Numero di pagine", { type: "number", min: 1, max: 9999 }),
        campo("Copie", el("input", { name: "copie", type: "number", min: 1, max: 99, value: libro.copie || 1 })),
        campo("Di che cosa parla?", el("textarea", { name: "descrizione", rows: 3, maxLength: 600, value: libro.descrizione || "" })),
        el("button", { type: "submit", class: "btn btn-grande" }, "Salva"),
      ],
      async (dati) => {
        stato.db = await Archivio.chiama("salvaLibro", { libro: { ...dati, id: libro.id, copertina: foto } });
        $("#finestra").close();
        disegnaDocente();
        messaggio("Libro salvato.");
      }
    )
  );
}

// data di oggi come AAAA-MM-GG, secondo l'orologio di questo computer
const oggi = () => new Date().toLocaleDateString("sv-SE");

function scarica(nome, contenuto, tipo) {
  const url = URL.createObjectURL(new Blob([contenuto], { type: tipo }));
  el("a", { href: url, download: nome }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function scaricaCsv() {
  // l'apostrofo impedisce che Excel esegua un testo come formula
  const cella = (v) => `"${String(v).replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`;
  const righe = [
    ["Nome", "Classe", "Libro", "Stato", "Preso il", "Restituito"],
    ...stato.db.prestiti.map((p) => [
      p.nome, p.classe, titoloDi(p), p.stato,
      data(p.consegnatoIl), data(p.restituitoIl),
    ]),
  ];
  const csv = "﻿" + righe.map((r) => r.map(cella).join(";")).join("\r\n");
  scarica(`prestiti-${oggi()}.csv`, csv, "text/csv;charset=utf-8");
}

function ripristina(e) {
  const file = e.target.files[0];
  if (!file || !confirm("Il backup sostituirà tutti i dati attuali. Continuare?")) return;
  prova(async () => {
    stato.db = await Archivio.chiama("importa", { db: JSON.parse(await file.text()) });
    disegnaDocente();
    messaggio("Backup ripristinato.");
  });
}

/* ---------------- avvio ---------------- */

$("#cerca").addEventListener("input", disegnaLibreria);
// se cambia la larghezza della finestra, i gruppi si ridistribuiscono sui ripiani
let larghezzaDisegnata = larghezzaScaffali();
addEventListener("resize", () => {
  if (larghezzaScaffali() === larghezzaDisegnata) return;
  larghezzaDisegnata = larghezzaScaffali();
  disegnaLibreria();
});
$("#solo-liberi").addEventListener("change", disegnaLibreria);
$("#btn-area").addEventListener("click", (e) =>
  stato.db ? mostraVista(false) : prova(accedi, e.currentTarget));
$("#finestra .chiudi").addEventListener("click", () => $("#finestra").close());
$("#finestra").addEventListener("close", () => document.body.append($("#messaggio")));
$("#scheda-laterale .chiudi").addEventListener("click", riponi);
// un clic sul legno vuoto o il tasto Esc rimettono il libro a posto
$("#scaffali").addEventListener("click", (e) => { if (!e.target.closest(".libro, .freccia")) riponi(); });
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && stato.aperto && !$("#finestra").open) riponi();
});

disegnaLibreria(); // mostra subito i libri, anche se la connessione è lenta
prova(aggiornaPubblico);
