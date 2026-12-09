/* Atmosfera della libreria: giorno e sera, la parete e le piccole sorprese. */
(() => {
  const radice = document.documentElement;
  const meta = document.querySelector('meta[name="theme-color"]');
  const senzaMoto = matchMedia("(prefers-reduced-motion: reduce)");
  const dici = (testo) => typeof messaggio === "function" && messaggio(testo);
  const el = (id) => document.getElementById(id);

  /* ---------- giorno e sera ---------- */
  const tasto = el("btn-tema");

  function mostraTema(tema) {
    const sera = tema === "notte";
    tasto.setAttribute("aria-pressed", String(sera));
    tasto.setAttribute("aria-label", sera ? "Spegni la lampada: torna al giorno" : "Accendi la lampada: passa alla sera");
    meta?.setAttribute("content", sera ? "#17102b" : "#67288a");
  }

  function cambiaTema() {
    const nuovo = radice.dataset.tema === "notte" ? "giorno" : "notte";
    radice.dataset.tema = nuovo;
    mostraTema(nuovo);
    try { localStorage.setItem("tema", nuovo); } catch { /* la scelta vale solo per questa visita */ }
    dici(nuovo === "notte" ? "Buonasera! La lampada è accesa." : "Buongiorno! Il sole è tornato.");
  }

  tasto.addEventListener("click", cambiaTema);
  mostraTema(radice.dataset.tema);

  /* ---------- la torcia segue il mouse (solo di sera) ---------- */
  let attesaTorcia = false;
  addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse" || attesaTorcia) return;
    attesaTorcia = true;
    requestAnimationFrame(() => {
      radice.style.setProperty("--mx", e.clientX + "px");
      radice.style.setProperty("--my", e.clientY + "px");
      attesaTorcia = false;
    });
  });

  /* ---------- finestra: un uccellino o una stella cadente ---------- */
  el("btn-cielo").addEventListener("click", () => {
    const cielo = el("btn-cielo").querySelector(".cielo");
    const sera = radice.dataset.tema === "notte";
    const figura = document.createElement("span");
    figura.className = sera ? "stella-cadente" : "uccello";
    cielo.append(figura);
    setTimeout(() => figura.remove(), 2600);
    if (sera) dici("Una stella cadente! Esprimi un desiderio… magari un libro nuovo.");
  });

  /* ---------- pioggia di libri: 5 clic sul logo, oppure il codice segreto ---------- */
  function pioggiaDiLibri() {
    dici("Pioggia di libri! Attenti alla testa.");
    if (senzaMoto.matches) return;
    const colori = ["--pal-coral", "--pal-mustard", "--pal-sky", "--pal-green", "--pal-lilac", "--pal-magenta", "--pal-steel-blue", "--pal-salmon"];
    const stile = getComputedStyle(radice);
    const cielo = document.createElement("div");
    cielo.className = "pioggia";
    cielo.setAttribute("aria-hidden", "true");
    for (let i = 0; i < 32; i++) {
      const libro = document.createElement("span");
      libro.className = "libro-cade";
      libro.style.setProperty("--x", Math.random() * 100 + "vw");
      libro.style.setProperty("--c", stile.getPropertyValue(colori[i % colori.length]));
      libro.style.setProperty("--d", 1.6 + Math.random() * 1.4 + "s");
      libro.style.setProperty("--ritardo", Math.random() * 1.2 + "s");
      libro.style.setProperty("--s", Math.random() * 120 - 60 + "px");
      libro.style.setProperty("--r", Math.random() * 720 - 360 + "deg");
      cielo.append(libro);
    }
    document.body.append(cielo);
    setTimeout(() => cielo.remove(), 4600);
  }

  let clicLogo = 0;
  let fineClic = null;
  document.querySelector(".logo")?.addEventListener("click", () => {
    clearTimeout(fineClic);
    fineClic = setTimeout(() => { clicLogo = 0; }, 1500);
    if (++clicLogo >= 5) { clicLogo = 0; pioggiaDiLibri(); }
  });

  /* codice segreto: ↑ ↑ ↓ ↓ ← → ← → B A, e i dorsi cambiano colore */
  const codice = ["ArrowUp", "ArrowUp", "ArrowDown", "ArrowDown", "ArrowLeft", "ArrowRight", "ArrowLeft", "ArrowRight", "b", "a"];
  let passo = 0;
  document.addEventListener("keydown", (e) => {
    if (e.target.closest?.("input, textarea, select")) return;
    const tasto = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    passo = tasto === codice[passo] ? passo + 1 : tasto === codice[0] ? 1 : 0;
    if (passo < codice.length) return;
    passo = 0;
    radice.classList.add("arcobaleno");
    setTimeout(() => radice.classList.remove("arcobaleno"), 6200);
    dici("Codice segreto! I dorsi cambiano colore.");
  });
})();
