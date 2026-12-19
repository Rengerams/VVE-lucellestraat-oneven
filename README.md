# VvE-Klucht: 23-1 — Auto-Cinema

A satirical 3D web game about ten years of VvE Lucellestraat 1–35: dakgebreken, spookvolmachten, lege notulenpagina's, 125 gestolen VanMoofs en de rode leasebak die daar op de stoep staat alsof hij de voorzitter is.

You play as Renger van 23-1. Inspect the roof, collect the 5:126 BW evidence, survive the ALV and drive the leasebak through a completely unnecessary cinematic joyride.

## Run it

Requires **Node.js 22.12 or newer**.

```bash
npm install
npm run dev
```

Open <http://localhost:3000>.

`npm start` is the same as `npm run dev`.

Production build:

```bash
npm run build
npm run preview
```

## Controls

| Action | Control |
| --- | --- |
| Move | `WASD` or arrow keys |
| Sprint | `Shift` |
| Jump | `Space` |
| Interact with an item, resident or car | `E` or click |
| Enter / leave the leasebak | `E` near the car |
| Drive the leasebak | `WASD` or the touch pad |
| Horn | `F` while driving |
| Rotate camera | Drag |
| Zoom camera | Mouse wheel |
| Hide / show the control dock | `H` |
| Toggle cinematic presentation | **Regisseur aan/uit** in the HUD |

## The cars

- The red **Leasebak** on the stoep is drivable. It has feelings, a spoiler, underglow and eyebrow game.
- Drive 60 metres for the **Auto-Cinema** bonus.
- Two traffic cars and three parked neighbours share the street, all with windscreen opinions.
- The new **Leasebak** music track can be selected with the track button in the HUD.

## Notes

- Everything runs in the browser. There is no backend or configuration required.
- The 3D game, intro, dossier and source PDFs are all served by Vite from this repository.
- The dossier fields and cinematic preference are stored in the browser's local storage.
- `npm run lint` runs the TypeScript check.
