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

## Publishing

Commit and push, then `bin/publish_package_branch.sh`: it tests, builds, and prints what goes in the app's package.json.

## Our changes

Based on 3.0.0.

| Change | Where | Official files changed | Offered upstream |
|---|---|---|---|
| Reads Guitar Pro 3 to 8 files, given to `load()` as a Blob | `src/Plugins/GuitarPro`, `test/Plugins/GuitarPro`, `test/Util/GuitarProTestFiles.ts` | `OpenSheetMusicDisplay.ts` (`loadGuitarPro()`), `TabNote.ts` (`Techniques`), `src/Plugins/index.ts` | no |
| Harmonics in tablatures (`<7>`, `0 <12>`); "let ring" and "P.M." small and level along a staffline | `TabTechniques.ts` | `VexFlowConverter.ts` (`CreateTabNote()`), `MusicSheetCalculator.ts` (`placeTechniqueTexts()`), `UnknownExpression.ts`, `EngravingRules.ts` | no |
| The notes of a sheet as they sound, for a player: `createPlaybackScore()` | `src/Plugins/Playback`, `test/Plugins/Playback` | `src/Plugins/index.ts` | no |
| Publishes the build to the branch `package` | `bin/publish_package_branch.sh` | none | no, only for us |

Read, but not drawn yet: whammy bar, vibrato, slides into and out of a note, and the kind of a harmonic (N.H., S.H., ...).

The Guitar Pro reader is based on the Rust crate [guitarpro](https://github.com/slundi/guitarpro) (MIT, its license is in the
folder). alphaTab (MPL-2.0) was used only to compare results: none of its code is here, and none may be copied here.
