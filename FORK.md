# OpusVault's fork of OpenSheetMusicDisplay

OpusVault draws its scores with this fork. It follows the official releases and adds what the app needs.

## Branches

| Branch | What it is |
|---|---|
| `develop` | The official `develop`, never changed here |
| `feat/…`, `fix/…` | One change each, from `develop`: what is offered upstream as a pull request |
| `opusvault` | An official release plus all our changes: what the app uses |

## Rules

- New code goes in a folder of its own (`src/Plugins/…`), which the official repository doesn't have.
- In the official files, only the line that calls it. A fix of their own code is the exception.
- Only what any user of OSMD could want goes here. The player, the mixer and the screens are the app's.
- Every change is listed below.

## Updating

Merge the new release's tag into `opusvault`, run `npm test`, and compare the drawings
(`npm run generate:blessed` before the merge, `npm run test:visual:build` after it).

## Our changes

Based on 3.0.0.

| Change | Where | Official files changed | Offered upstream |
|---|---|---|---|
| Reads Guitar Pro 3 to 8 files, given to `load()` as a Blob | `src/Plugins/GuitarPro`, `test/Plugins/GuitarPro`, `test/Util/GuitarProTestFiles.ts` | `OpenSheetMusicDisplay.ts` (`loadGuitarPro()`), `TabNote.ts` (`Techniques`), `src/Plugins/index.ts` | no |

Read, but not drawn yet: whammy bar, vibrato, slides into and out of a note, and the harmonics' `<12>` in tablatures.

The Guitar Pro reader is based on the Rust crate [guitarpro](https://github.com/slundi/guitarpro) (MIT, its license is in the
folder). alphaTab (MPL-2.0) was used only to compare results: none of its code is here, and none may be copied here.
