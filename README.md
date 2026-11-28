# Raffle Drawer

A 3D raffle / lottery app for live events. Participants appear as cards that form a spinning sphere; winners fly to the front with confetti. Inspired by [log-lottery](https://github.com/LOG1997/log-lottery) (MIT), rebuilt with React + Three.js.

**Live app:** https://dimetriyojose.github.io/raffledrawer/ — deployed automatically from `main` by GitHub Actions. Each browser keeps its own data; use Settings → Export backup to move it between computers.

## Run

```
npm install
npm run dev      # http://localhost:5173
npm test         # draw-engine and importer tests
npm run build    # static site in dist/ (works from any folder or file host)
```

## Use

1. **Admin → Participants**: import `.xlsx` / `.csv` (header row with `Name`, optional `Code`, `Department`, `Entries`) or load sample data.
2. **Admin → Prizes**: set each prize's total winners and how many are revealed per round.
3. **Draw stage** (`/`): `Space` = start → draw → stop → next round. `Esc` = back / cancel / void & redraw.
4. **Admin → Winners**: audit log of every round (time, pool size, voided rounds), CSV export.
5. **Admin → Settings**: title, colours, auto-stop, weighted draws, JSON backup/restore.

## Fairness

- Winners are picked with `crypto.getRandomValues` and rejection sampling (no modulo bias), at the moment the operator presses Stop. The spinning animation is purely cosmetic.
- Every revealed round is saved immediately, so refreshing the page can't discard a result; a redraw marks the round as **voided** rather than deleting it.
- By default a person can win only once; per prize you can allow previous winners. Optional weighted mode uses each person's `Entries` as their ticket count.

## Layout

- `src/lib/random.ts`, `src/lib/draw.ts`: pure draw logic (tested)
- `src/lib/importer.ts`: CSV/XLSX import (tested)
- `src/store/useRaffle.ts`: Zustand store persisted to IndexedDB
- `src/stage/StageController.ts`: Three.js CSS3D scene (grid, sphere, spin, reveal)
- `src/pages/*`: draw stage and admin pages
