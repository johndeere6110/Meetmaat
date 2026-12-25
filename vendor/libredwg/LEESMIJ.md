# LibreDWG (webversie)
Zet in Meetmaat een DWG (AutoCAD) om naar DXF. Wordt pas opgehaald als iemand een DWG opent.

- `libredwg-web.js` en `libredwg-web.wasm`: ongewijzigd uit npm-pakket `@mlightcad/libredwg-web` 0.9.10 (map `wasm/`).
- `omzetten.js`: klein stukje van Meetmaat dat dit op de achtergrond (worker) aanroept.
- Licentie: GPL-3.0 of nieuwer, zie `COPYING`.
- Broncode: https://github.com/mlightcad/libredwg-web en https://github.com/LibreDWG/libredwg

Nieuwe versie erin zetten? Hoog dan ook `DWG_CACHE` in `sw.js` op, anders blijven telefoons de oude gebruiken.
