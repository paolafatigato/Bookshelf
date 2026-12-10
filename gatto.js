/* Il gatto della libreria: sdraiato di lato sul primo ripiano, in fila con i libri.
   Dorme; quando il mouse si muove apre gli occhi e li segue; al clic fa le fusa.
   A volte invece è accoccolato sulla mensola con la coda a penzoloni e dorme sodo: muove orecchie, baffi e coda. */

// larghezza minima e massima del gatto: i libri sono alti 250–290 px, il gatto sdraiato deve stare in proporzione
const GATTO_MIN = 230, GATTO_MAX = 360;

const GATTO_SVG = `<svg viewBox="0 0 200 106" aria-hidden="true">
  <path class="coda" d="M164 94c28 0 36-34 16-54" fill="none" stroke="#f0a35e" stroke-width="15" stroke-linecap="round"/>
  <g class="respiro">
    <path d="M26 52 33 12 70 36ZM82 36 116 12 126 52Z" fill="#f0a35e" stroke="#f0a35e" stroke-width="6" stroke-linejoin="round"/>
    <path d="M16 90C12 58 34 32 78 32c56 0 98 20 96 62 0 6-4 10-12 10H28c-8 0-12-6-12-14Z" fill="#f0a35e"/>
    <path d="M44 74 22 70M44 79 24 84M108 74 130 70M108 79 128 84" fill="none" stroke="#3a2230" stroke-width="1.6" stroke-linecap="round"/>
  </g>
  <g class="occhi-aperti">
    <circle cx="57" cy="58" r="12.5" fill="#fff"/>
    <circle cx="95" cy="58" r="12.5" fill="#fff"/>
    <circle class="pupilla" cx="57" cy="58" r="6.5" fill="#2b1a2a"/>
    <circle class="pupilla" cx="95" cy="58" r="6.5" fill="#2b1a2a"/>
  </g>
  <g class="occhi-chiusi" fill="none" stroke="#3a2230" stroke-width="2.6" stroke-linecap="round"><path d="M46 60q11 9 22 0M84 60q11 9 22 0"/></g>
  <g class="occhi-felici" fill="none" stroke="#3a2230" stroke-width="2.8" stroke-linecap="round"><path d="M46 64q11-13 22 0M84 64q11-13 22 0"/></g>
</svg>`;

// la coda a penzoloni: otto anelli uno dentro l'altro, così la stessa piccola rotazione la arriccia tutta
const CODA_PENZOLONI = Array.from({ length: 8 }, (_, i) => 84 + (7 - i) * 7).reduce(
  (dentro, y) => `<g class="anello" style="transform-origin:186px ${y}px"><path d="M186 ${y}v7"/>${dentro}</g>`, "");

const GATTO_NANNA_SVG = `<svg viewBox="0 -14 200 106" aria-hidden="true">
  <path class="pancia" d="M56 90V86C56 54 85 28 121 28h8c36 0 65 26 65 58v4Z" fill="#f0a35e"/>
  <path d="M8 90C8 66 30 46 56 46s48 20 48 44Z" fill="#f0a35e"/>
  <g fill="#f0a35e" stroke="#f0a35e" stroke-width="5" stroke-linejoin="round">
    <path class="orecchio-sx" d="M23 60 28 36 46 49Z"/>
    <path class="orecchio-dx" d="M56 48 73 32 79 57Z"/>
  </g>
  <g class="occhi-felici" fill="none" stroke="#3a2230" stroke-width="2.6" stroke-linecap="round"><path d="M22 72q7-9 14 0M54 72q7-9 14 0"/></g>
  <circle cx="45" cy="78" r="3.5" fill="#fd6e72"/>
  <g fill="none" stroke="#fdf9de" stroke-width="2" stroke-linecap="round">
    <path class="baffi-sx" d="M37 80 13 76M37 82 14 89"/>
    <path class="baffi-dx" d="M53 80 77 76M53 82 76 89"/>
  </g>
  <g fill="none" stroke="#f0a35e" stroke-width="13" stroke-linecap="round">${CODA_PENZOLONI}</g>
</svg>`;

// la posa si sceglie una volta per visita: cercando o filtrando il gatto non cambia
const GATTO_IN_NANNA = Math.random() < 0.5;

const CUORE_SVG = '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M12 21s-8-5.2-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 5.8-8 11-8 11Z"/></svg>';

function creaGatto(larghezza) {
  const gatto = document.createElement("button");
  gatto.type = "button";
  gatto.id = "btn-gatto";
  gatto.className = GATTO_IN_NANNA ? "gatto nanna" : "gatto";
  gatto.style.setProperty("--gatto-l", larghezza + "px");
  gatto.setAttribute("aria-label", "Il gatto sullo scaffale: accarezzalo");
  gatto.innerHTML = GATTO_IN_NANNA ? GATTO_NANNA_SVG : GATTO_SVG;
  let calmo = null;
  gatto.addEventListener("click", () => {
    gatto.classList.add("felice");
    clearTimeout(calmo);
    calmo = setTimeout(() => gatto.classList.remove("felice"), 2800);
    for (let i = 0; i < 3; i++) {
      const cuore = document.createElement("span");
      cuore.className = "cuoricino";
      cuore.innerHTML = CUORE_SVG;
      cuore.style.left = 20 + Math.random() * 50 + "px";
      cuore.style.top = "-6px";
      cuore.style.setProperty("--dx", Math.random() * 30 - 15 + "px");
      cuore.style.animationDelay = i * 0.18 + "s";
      gatto.append(cuore);
      setTimeout(() => cuore.remove(), 2100);
    }
    if (typeof messaggio === "function") messaggio("Prrr… il gatto ti ha fatto le fusa.");
  });
  return gatto;
}

/* Con il mouse il gatto si sveglia e gli occhi seguono il cursore; fermo per qualche secondo, torna a dormire. */
(() => {
  let attesa = false;
  let sonno = null;
  addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse" || attesa) return;
    attesa = true;
    requestAnimationFrame(() => {
      attesa = false;
      const gatto = document.getElementById("btn-gatto");
      if (!gatto) return;
      gatto.classList.add("sveglio");
      clearTimeout(sonno);
      sonno = setTimeout(() => gatto.classList.remove("sveglio"), 4000);
      const occhi = gatto.querySelector(".occhi-aperti")?.getBoundingClientRect();
      if (!occhi || !occhi.width) return;
      const dx = e.clientX - (occhi.left + occhi.width / 2);
      const dy = e.clientY - (occhi.top + occhi.height / 2);
      const distanza = Math.hypot(dx, dy) || 1;
      const forza = Math.min(1, distanza / 220) * 3.2; // gli occhi si muovono di pochi punti dentro il disegno
      gatto.querySelectorAll(".pupilla").forEach((p) => {
        p.style.translate = `${(dx / distanza) * forza}px ${(dy / distanza) * forza}px`;
      });
    });
  });
})();
