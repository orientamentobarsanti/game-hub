# ⚛️ Game Hub
Una PWA (**progressive web app**) di vetrina, (costituita da sotto progetti in css, html e js), di orientamento scolastico mediante la condivisione di giochi autogenerati.


## 🏗️ Struttura

```text
game-hub/
├── .github/
│   └── workflows/
│       └── update-games-deploy.yml
├── games/
│   ├── 1-soccer/
│   │   ├── index.html
│   │   ├── cover.png
│   │   └── game.json
│   └── 2-tetris/
│       ├── index.html
│       ├── cover.png
│       └── game.json
├── icons/
│   ├── icon-192.png
│   └── icon-512.png
├── games.json   # generato automaticamente dalla GitHub Action        
├── index.html          # HTML vetrina PWA
├── LICENSE  
├── manifest.json       # configurazione installazione PWA
├── README.md       # questa guida
└── script.js       # JavaScript della vetrina PWA
└── style.css       # CSS della vetrina PWA
└── sw.js       # service worker (cache + offline base)
```

### 📄Metadata di ogni gioco

Ogni gioco sotto la cartella games, ha un cartella numerata con il nome del gioco. Essa contiene un file `game.json` di metadata con la seguente struttura:

```json
{
"name": " ",
"description": " ",
"image": " "
}
```
### 🚀Aggiornamento automatico Hub

Il file `.github/workflows/update-games-deploy.yml` ad ogni push su main (o master) di un nuovo gioco, legge le sottocartelle di games/, verifica che contengano index.html e scrive l'array ordinato in games.json (con ordinamento naturale così 2-tetris viene prima di 10-snake). Se il file non cambia, non crea commit inutili. L'hub si aggiornerà in automatico e visualizzerà i giochi nuovi in vetrina.


## 🛠️ Utilizzo per sviluppo

Utilizzare una versione di vs.code portatile, configurata con git per scaricare la vetrina pushato ed aggiornato dal docente. Ecco le fasi:

* apri vs.code (versione orientamento configurato con questa cartella di progetto)
* clona il repository
* utilizza le estensioni vscode per la live preview e lo sviluppo web
* al prossimo riavvio fai sempre la pull del repository per gli aggiornamenti

### 🖥️ Anteprima Live in VS Code (Live Preview)

Per visualizzare il risultato del progetto (`index.html`, `style.css` e `script.js`) **direttamente dentro VS Code**, affiancato al codice e con ricaricamento automatico ad ogni modifica, utilizza l'estensione ufficiale **Live Preview** di Microsoft:

1. Apri il file **`index.html`** nell'editor **all'interno della cartella del gioco** che vuoi modificare.
2. Clicca sull'icona **Mostra anteprima** (rettangolo con lente d'ingrandimento) in alto a destra nella barra della scheda, oppure premi `Ctrl + Shift + P` e digita **`Live Preview: Show Preview`**.
3. Si aprirà una finestra di anteprima affiancata al codice che si aggiornerà in tempo reale ad ogni modifica (consigliato tenere attivo **`File → Salvataggio automatico`**).

> **Suggerimento:** se vuoi aprire la pagina anche nel browser esterno, clicca sull'icona con le tre lineette dentro la finestra di anteprima e seleziona **Apri in Browser esterno**.


## 📱 Apri la vetrina su cellulare

[![QR Code Game Hub](https://api.qrserver.com/v1/create-qr-code/?size=240x240&margin=12&data=https%3A%2F%2Forientamentobarsanti.github.io%2Fgame-hub%2F)](https://orientamentobarsanti.github.io/game-hub/)

Oppure apri direttamente: [https://orientamentobarsanti.github.io/game-hub/](https://orientamentobarsanti.github.io/game-hub/)
