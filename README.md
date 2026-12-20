# VvE Dossier — Lucellestraat 23-1

Interactief dossier en satirische 3D-game rondom **VvE Lucellestraat 1 t/m 35 (oneven nummers), Amsterdam** — met de betwiste ALV van 9 december 2026, dakinspectierapporten (2022 & 2026), het Hageman-rapport (2019, dossier 10079), ingekomen stukken (23-1, 3H & 13-1), archiefstukken (2016–2026), schadefoto's en een interactieve kaart.

## Overzicht

De applicatie combineert twee onderdelen in één React/Vite-frontend:

1. **Juridisch dossier**
   - **Ingebrekestelling & brieven** (`NoticeWorkspace`): concepttekst ex art. 5:126 BW met export/kopieerfuncties.
   - **Documenten & verzoeken** (`DocumentsTracker`): overzicht en status van opgevraagde stukken (presentielijst, volmachten, stemtelling, KvK).
   - **Termijnbewaking** (`TimelineCalendar`): tijdlijn rondom de ALV van 9 dec 2026 en vervolgstappen.
   - **Quorumcontrole** (`QuorumCalculator`): breukdelen- en stemmenrekenmachine (721 stemmen).
   - **Kroniek & Bronstukken**: archiefverhalen (2016–2026), gekoppelde PDF-rapporten en de acht unieke schadefoto's van Lucellestraat 23-1.
   - **Kaart** (`LucellestraatMap`): interactieve Google Maps-weergave van de Lucellestraat in Amsterdam.

2. **3D VvE-game (`Three.js`)**
   - Verken het dak en de binnentuin van Lucellestraat 1–35 met weerstanden (loze beloftes, spookvolmachten, lekkages), NPC's, fotoborden en weersstanden (`Zon`, `Schemer`, `Regen`).
   - **Interactieve mini-games (`BuurtStuntModal`)**:
     - *Schroef de Deurdranger Vast!* (timing-game bij het hek van nr. 1)
     - *Laad Je Eigen AA-Batterijlamp Op!* (0 Watt VvE-stroom in de berging)
     - *Verjaag de Slachtafval-Meeuwen!* (dak & tv-schotel 2022)
     - *Hageman Inspectie (Dossier 10079)* (roestende stalen liggers vs. binnenmuurtje)
     - *De Enkele Baksteen & Standleiding-Check* (afwijkingen in de schacht 23-1)
     - *Gordijnrail-Balans boven het Kozijn* (houd de losse roede 5 seconden waterpas)
     - *JVB Antwoord-Bingo* (3 op een rij met klassieke VvE-antwoorden)
   - **Eindgevecht (`AlvBossFight`)** aan de ALV-vergadertafel.
   - **Koffie-Dash**, combo-multiplier, coyote time, jump buffer en lokale records in `localStorage` (`vve-game-records-v1`).

## Besturing in de 3D-game

| Actie | Toets |
| :--- | :--- |
| Lopen | `WASD` of pijltjestoetsen |
| Springen | `Spatie` |
| Sprinten | `Shift` |
| Koffie-Dash | `F` |
| Interactie / Mini-game openen | `E` |
| Kaartje sluiten | `Q` |
| Mini-game keuzes | `1` / `2`, `←` / `→`, `Spatie` of klik |
| Sluit overlay / Annuleren | `Esc` |

## Projectstructuur

```text
.
├── index.html                  # HTML-entry & metadata
├── metadata.json               # App-naam en capabilities
├── package.json                # Dependencies en npm-scripts
├── public/assets/aistudio/     # Archief-PDF's, bouwtekeningen en schadefoto's
└── src/
    ├── App.tsx                 # Hoofdapplicatie met lazy-loaded dossier- en gamemodules
    ├── main.tsx                # React-bootstrap met ErrorBoundary
    ├── components/             # Dossierpanelen, HUD, intro, map, mini-games & boss fight
    ├── data/                   # Archiefverhalen, dossierdata en bingokaartdata
    ├── game/                   # Three.js-engine, world/NPC-builders, audio, FX & textures
    ├── types/                  # TypeScript-definities
    └── utils/                  # Hulpfuncties
```

## Lokaal draaien

### Vereisten

- Node.js (20+ aanbevolen)
- npm

### Installatie & starten

```bash
npm install
cp .env.example .env
# Vul desgewenst VITE_GOOGLE_MAPS_API_KEY in voor het tabblad Kaart
npm run dev
```

De ontwikkelserver start op `http://localhost:3000`.

### Scripts

- `npm run dev` — start de Vite-ontwikkelserver op poort `3000`
- `npm run build` — maakt een productiebuild in `dist/`
- `npm run preview` — bekijkt de productiebuild lokaal
- `npm run lint` — voert TypeScript-typecontrole uit (`tsc --noEmit`)
- `npm run clean` — verwijdert `dist/` en eventuele buildresten

## Omgevingsvariabelen

Zie `.env.example`:

- `VITE_GOOGLE_MAPS_API_KEY` — vereist voor de live Google Maps-weergave op het kaarttabblad.

## Privacy-opmerking

Plaats geen persoonlijke e-mailadressen, telefoonnummers, API-sleutels of andere geheimen in `.env.example` of publieke broncode.
