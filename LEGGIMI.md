# Ms Fatigato's Bookshelf

## Chi può fare cosa
- **Tutti** (senza accesso o con qualsiasi account): guardano i libri e vedono se sono disponibili.
- **Solo l'insegnante** (l'account Google scritto in `firestore.rules`): Area insegnante, prestiti, archivio, catalogo.

## Come funziona
1. I libri stanno di dorso sullo scaffale. Passando sopra con il mouse il libro si gira e mostra la copertina; un clic solleva il libro al centro dello schermo, aperto sulla prima pagina dove si legge la storia, e apre la scheda; un clic sul libro, la ✕ o il tasto Esc lo rimettono a posto. Su tablet e telefono: un tocco per la copertina, un secondo tocco per aprirlo.
2. Premi **Area insegnante** ed entra con Google.
3. In **📖 In prestito** scegli libro, nome, classe e giorno.
4. Quando il libro torna premi **Restituito**. Tutto resta in **🗂️ Archivio**.

## Aggiungere libri
Area insegnante → **📚 Libri** → **Aggiungi un libro**, con la foto della copertina.

## Dividere gli scaffali
All'apertura i libri stanno tutti sullo stesso scaffale, che si scorre di lato, vicini per raccolta (per esempio tutti gli Shakespeare) o, se non ce l'hanno, per autore. Con **Dividi per** si possono separare per genere, livello CEFR, raccolta, autore o editore: i gruppi piccoli condividono lo scaffale, divisi da un fermalibro, con un'etichetta colorata sul legno. Compila questi campi (e il numero di pagine) in ogni libro: quelli senza dato finiscono sullo scaffale "non indicato". Per aggiungere un altro modo di dividere, basta una riga in `DIVISIONI` (file `app.js`).

## Pubblicare con Firebase
Nella console (console.firebase.google.com, progetto `bookshelf-baf84`):
1. **Authentication → Inizia → Metodo di accesso → Google → Abilita**.
2. **Firestore Database → Crea database**, posizione europea, modalità **produzione**.

Nel terminale, dalla cartella che contiene `firebase.json`:

    npx firebase-tools login
    npx firebase-tools deploy

Il sito sarà su https://bookshelf-baf84.web.app. Dopo ogni modifica ripeti `deploy`.

Per provarlo sul computer usa `localhost` (non `127.0.0.1` e non il doppio clic sul file); se compare "indirizzo non autorizzato", aggiungi il dominio in **Authentication → Impostazioni → Domini autorizzati**.

## Privacy
- Usa solo il nome (o nome e iniziale), mai cognomi completi o altri dati.
- Chi ha il link può vedere i libri e la disponibilità, non i nomi né l'archivio.
- Prima di pubblicare online, verifica con la scuola le regole sui dati degli alunni.
