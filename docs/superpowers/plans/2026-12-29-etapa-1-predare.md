# Etapa 1: stare și predare

Handoff for whoever continues the plan `2026-12-29-etapa-1-baza.md` (spec: `../specs/2026-12-29-setlistmaster-restructurare-design.md`). The working ledger was a git-ignored file on the first computer; everything still needed from it is here. Remove this file when stage 1 is finished.

## Where it stands

All parts are built and merged on `fix/critical-ux-overhaul` (`bce6709`), local only. The owner asked for no more tests or reviews, so **the merged code has never been run**.

| Task | State | Commits |
|---|---|---|
| 1-10 | done and reviewed | up to `f94179c` |
| 11 Live from Fir | reviewed once, findings fixed; fixes not reviewed, only partly tested | `00aa711`, `15a3fda` |
| 12 Planning Center import | reviewed once, serious findings fixed; **the fixes have never been run** | `6e375cd`, `eb1d868` |
| 13 copy and restore, 14 security | done and reviewed | `70dcf2c`, `61d0f78`, `4b13be9`, `4149e38` |
| 15 final verification, whole-branch review | skipped | |

### First thing to do when testing is wanted again
Unit, tsc, lint, build, then all browser tests in both sizes and the speed test alone. The import fixes need tests: chart without a key into a song with another key; a plan item changed to another song or arrangement; Planning Center unreachable; the question about an old song's key, and undoing its answer; `/api/pco` mapping.

### Known gaps
- Import: library and program are not saved as one when storage is full; failed service types and plan limits (8 types, 6 ahead, 2 past, 100 items) are not said; Escape while the program opens; long messages on a phone; empty charts asked for again; small list and refresh buttons in the Planning Center window.
- Correcting an old song's original key also moves chords typed by hand on the board for that song.
- Undoing "Adaugă" takes the rows out, but the songs it added stay in Piese.
- Live: focus on - / + beside the key is lost at a step; opening Live from Acasă offline waits for stage 2; Forward after closing the settings costs one extra Back.

## How the work is done
- One implementer per task, tests first, then a separate agent reviews the diff against the task, the spec and named risks; findings are fixed and re-checked (at most 5 rounds). At the end one review of the whole branch, one round of fixes, including the list of small points below.
- Checks for each task: `npm test`, `npx tsc --noEmit`, `npm run lint:count` (92 before the wip merge, must not grow past 97), full `npx playwright test` in both projects (`ecran`, `telefon`) on a finished build.
- Slow checks: run independent parts at the same time, but do not skip any.
- Playwright uses `channel: 'msedge'`. Where Edge is missing, choose the browser with an environment variable; the default stays Edge.
- Node 22 or newer is needed for `npm run dev` (wrangler in `next.config.mjs` fails on Node 21).
- User-facing text: Romanian, correct diacritics. Never print `.env*`. No deploy, no pull request, no merge without the owner's yes.

## Rulings that still bind
- R4 SongSheet labels the note "La piesa" when `row` is given, otherwise "Notitele mele" — both tests hold.
- R5 Task 12 adds the disabled text and reads source 'disabled'; Task 14 makes the server send it.
- R6 composeChart works per section: when the lyrics already have chords, sections that have chords stay untouched, sections without any chord get their progression, structure sections missing from the lyrics are appended — spec 5.5's general rule "niciun acord nu dispare" outranks "se ia ca atare" — costs a few extra lines in a chart if wrong. Brief test 'leaves lyrics that already have chords' changes accordingly.
- R7 vitest.config.mts instead of .ts — removes the CJS deprecation noise — trivial.
- R8 lone non-chord [..] line is a heading — accepted, needed for user-named sections.
- R9 a structure progression that differs from a section's own inline chords is dropped, as the board does today — the untouched old key still holds it — costs a lookup in the backup if wrong.
- R10 hyphenated progressions (G-D-Em-C) join the fix round: old data may contain them and they would vanish.
- R11 Task 3 fills PairRow from the row's resolved library song (id, then title), like getBoardProgram, and resolves drawings with normalizeTitle — otherwise the old board pairs differently.
- R12 migrateToPrograms also returns `placements: Record<programId, Record<drawnKey, itemId>>`; the boot code (Task 6, with CanvasLayer.programItemId) writes programItemId on the old layers — otherwise a row that became an arrangement no longer finds its drawing — additive field on layers, cheap to drop.
- R13 a row's own title or meter that differs from its song goes into row.note (joined with " • ") — the widget shows both today, nothing may vanish — cosmetic if wrong.
- R14 numeric text is accepted for transpose_steps as for tempo ("66 bpm" -> 66).
- R15 pairDrawnSongs gets three passes: programItemId, exact songId, then title — placements are now stored, so a wrong pair would change chords — small difference from `take`, only for same-title songs.
- R16 R13 does not note a row meter of "4/4": the old widget wrote it as a default — cosmetic.
- R17 selecting something on the board never changes a running click; choosing a row, or moving to a song in Live, does — a rehearsal must not be disturbed by editing — the user presses the row if they want the tempo.
- R18 Task 5 adds CanvasLayer.programItemId (type only) and boot tags old layers from placements as part of the same all-or-nothing write — R12 needs it and the write must be atomic with the migration.
- R19 watchOtherWindows also covers the canvas key — spec's edge-case table says the other window reloads — two windows otherwise overwrite each other's boards.
- R20 the reviewer's five minors join the round: all are small and guard user data; exception: a full cross-window lock is not needed.
- R21 the open Minor (boot.ts:51,60: giving way to a finished window may remove the library key -> permanent `failed`) is fixed in Task 6: when giving way, put back only keys whose previous value is not null.
- R22 minors 1-6 of that review join the round except minor 3 (alignment of bracketed chord rows), which is included only if a chord row over a lyric can be told apart from a progression without guessing — small fixes in touched code.
- R23 on mixed boards, drawings in no library take boardTranspose always (before: whichever song was current) — the old result changed with the selection, so there is no single "before" — user can change it per row.
- R24 Task 7 also fixes: placing "[G]-[D]-[Em]" keeps every chord (parser splits a group into one token per chord); a keyless song given a key by hand shows exactly that key; the bar shows an "unknown key" state for a song without key instead of the previous song's key.
- R25 minors 1, 2, 5, 6 join the round, plus the two deferred Task 2 minors (Bb -> A# with unknown key at 0 steps; "[Coda]" inline transposed). Minor 3: loose chords in shared links stay on one fixed key (the link's first/active board key), not the visible song. Minor 4 is a known limit.
- R26 on the board, Live, PDF and links a keyless song shows chords as written at 0 steps (letters); with steps, spelling follows a fixed rule of the chord itself, never the last board key — today's label depends on the previously chosen song, so there is no stable "before" to protect.
- R27 an unknown suffix after a valid root counts as a chord; only known words are blocked.
- R28 R26 stands for old boards in Nashville: a keyless song shows letters until it gets a key — the plan says "fără tonalitate nu există grade" and the old numbers depended on the song chosen before — cost: the user picks the key once. To mention to the user.
- R29 minors 2, 3, 4 join the round; minor 1 (exit from Live started on Acasă) goes to Task 10 with lastView.
- R30 fix = draft per song kept in sessionStorage, plus Back closes the studio through the same question; on save, a chart changed meanwhile asks first — losing work silently is the worst case — cost: a little more code in the modal.
- R31 minors 3, 4, 5, 6, 7, 8 and "1 rânduri" join the round; 1 and 2 go to Task 10 (line "Aici scrii în tonalitatea originală, D"; KeyPicker with keysFrom for rows; SongSheet needs key={songId}); 9 (small targets inside studio chords on touch) goes to the final wave.
- R32 the Fir|Tabla switch replaces the address (Back leaves the program) and Live stays enabled on Tabla without songs (drawings can be shown) — a switch is not a page; cheap to change.
- R33 Duplica/Sterge only in Fir's menu is accepted; account on phone lives in Mai multe — brief puts the menu in ProgramHeader, Tabla keeps its own share/PDF buttons — cost: one more menu later.
- R34 notes stay out of the shared link and the PDF; only the texts change — "La piesa" is personal by design (spec: notitele mele), sending it would expose private text; whether "Doar duminica asta", transitions and moments should travel is the owner's product decision — to mention to the user.
- R35 the 5 minors join the round (small, same files), plus the same name pattern in SongDetails.tsx.

## Small points left for the final round
- Task 1: minor (deferred): structure section named with one letter A-G reads back as a chord.
- Task 1: minor (deferred): package-lock.json lost the `libc` field on 40 entries (npm version); Linux installs may fetch extra binaries.
- Task 1: minor (deferred): "G-Cm7-5" stays plain text (hyphen both separator and alteration).
- Task 3: minor (deferred): migrateToPrograms ~230 lines with nested closures (implementer asked to split while fixing).
- Task 3: minor (deferred): sample used by the widget may leave an unused twin.
- Task 3: minor (deferred): chart without chords V C V C + chorded lyrics V C keeps V C only (repeats lost; old key holds them).
- Task 3: minor (deferred): a song with no known meter can leave migration as 4/4 (old widget default); display falls back to 4/4 anyway.
- Task 4: minor (deferred): after sign-in from a deep link you land on /acasa.
- Task 4: minor (deferred): header buttons under 44 px; SegmentedControl and MessagesHub unused (decide in Task 10).
- Task 4: minor (deferred): hand-set tempo can be replaced at Stop; any click setting (mute/volume) blocks the catch-up; on phones the text toolbar covers the song list header while a layer is selected.
- Task 7: minor (deferred): a drawn song without a row still changes the library song's transpose_steps; a rebuilt taller song can overlap the one below.
- Task 7: minor (deferred): first test in src/data/delete.test.ts timed out at 5 s in two loaded runs (watch).
- Task 7: minor (deferred, final wave): add Acapela/A capela/Clapă/Crește/Electrică/Aleluia/Doamne… to the word list; Cb, Fb, E#, B# are never transposed (chordEngine getNoteIndex); "C/b" lowercase bass read as flat.
- Task 8: minor (deferred): deleting the example waits for IndexedDB without a time limit.
- Task 9: minor (deferred, final wave): lyric line in braces hidden in reading view (match only {name: …} and known bare names); studio draft of wrong shape crashes the sheet (shape check); storage banner misleading when only sessionStorage fails; PCO text fetch not cancelled when the studio closes and reopens on another song.
- Task 10: minor (deferred, final wave): `data-disabled:` in ui/dropdown-menu.tsx is Tailwind 4 syntax, disabled items of other menus look enabled; examples.test.ts can time out at 5 s under load; never-imported files (app-sidebar, MessagesHub, Badge, FloatingToolbar, StickyNote, textareaCaret).
- Task 10: minor (deferred, final wave): useName forgets the full name when the window regains focus mid-erasing (useName.ts:13-15); the open hint box disappears under the pointer when -/+ reaches the hinted key (SongRow.tsx:63); share text says "piesele" from a single song's board; a minor key set by hand on Tabla shows in Fir as "In lista veche scria".
- Before publishing: check that rate-limit namespace id 1001 is free in the Cloudflare account.

## To tell or ask the owner
- Notes, moments and transitions are not in the shared link or the PDF; the texts now say so. Should "Doar duminica asta" travel with the link?
- A song without a key shows letters, never Nashville numbers, until a key is chosen.
- Node 22 or newer is needed on the computer where Planning Center is used.
- Recordings are not in the copy, and those already on the device stay after a restore.
