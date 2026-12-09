# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
Alunni delle scuole medie (circa 11-13 anni, livelli di inglese indicativamente A2-B1) che sfogliano i libri su tablet, telefono o LIM e scelgono cosa leggere. Un'insegnante (Ms Fatigato) che gestisce prestiti, archivio e catalogo dall'Area insegnante, dopo l'accesso con Google.

## Product Purpose
Una libreria di classe online: i bambini vedono i libri, scoprono la storia e controllano se sono disponibili; l'insegnante registra prestiti e restituzioni. Successo: gli alunni trovano e scelgono un libro da soli, l'insegnante sa sempre dove sono i libri.

## Positioning
Non è un catalogo, è uno scaffale: i libri stanno di dorso, si girano per mostrare la copertina e si aprono al centro sulla prima pagina per leggere l'inizio della storia.

## Operating Context
Uso in classe e a casa, con tocco su tablet e telefono (un tocco per la copertina, un secondo per aprire). Dati su Firebase (Auth Google + Firestore). Sito pubblicato come statico (Firebase Hosting / GitHub Pages).

## Capabilities and Constraints
- Sito statico: HTML/CSS/JS semplice, nessun framework né build. Da mantenere.
- Vista pubblica: ricerca, filtro "solo libri disponibili", divisione scaffali per genere, livello CEFR, raccolta, autore, editore.
- Area insegnante: prestiti, archivio, catalogo libri con foto copertina.
- Link "Regalaci un libro" verso lista desideri Amazon.
- Interfaccia in italiano; i libri sono in inglese.

## Brand Commitments
Nome: "Ms Fatigato's Bookshelf". La metafora dello scaffale (dorsi, rotazione, apertura al centro) va preservata.

## Evidence on Hand
29 copertine reali in `copertine/`, catalogo in `libri.js`. Nessun testimonial o dato d'uso: non inventarne.

## Product Principles
1. Lo scaffale è il prodotto: ogni scelta di design serve la metafora fisica del libro.
2. Pensato per il tocco e per ragazzi di 11-13 anni: bersagli grandi, gesti semplici, nessun gergo.
3. Privacy prima di tutto: mai cognomi o dati sensibili; nomi e archivio visibili solo all'insegnante.
4. Semplicità tecnica: statico, senza dipendenze pesanti.

## Accessibility & Inclusion
Uso a touch e da tastiera (Esc chiude il libro); rispettare "reduce motion", dato che i libri si animano.
