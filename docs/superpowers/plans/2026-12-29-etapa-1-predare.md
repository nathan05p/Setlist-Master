# Etapa 1: stare și predare

Handoff for whoever continues the plan `2026-12-29-etapa-1-baza.md` (spec: `../specs/2026-12-29-setlistmaster-restructurare-design.md`). The working ledger was a git-ignored file on the first computer; everything still needed from it is here. Remove this file when stage 1 is finished.

## Where it stands

| Task | State | Commits |
|---|---|---|
| 1–9 | done, each reviewed by a separate agent | up to `bb36abb` |
| 10 Fir | done, reviewed, 9 findings fixed and confirmed | `39aaa6d`, `f94179c` |
| 11 Live from Fir | built, **not finished**: see below | `010e0ad` (wip) |
| 13 copy and restore | done, **not reviewed yet** | `70dcf2c` |
| 14 security, samples | done, **not reviewed yet** | `4b13be9` |
| 12 Planning Center import | not started | |
| 15 final verification | not started; step 4 (real data, tablet) needs the owner | |

Tasks 13 and 14 were made on `39aaa6d` in parallel and merged after 11's wip commit. The full browser suite has not run on the merged code.

### Task 11: what is left
1. Run `e2e/live.spec.ts`, `weight`, `keys`, `old-user`, `navigation`, `program` on a finished build. In the last recorded run of `live.spec.ts` (dev server, busy computer, before later edits) 18 passed and 5 failed: next song under 100 ms on a slow device; leaving by the address starts again at the first song; the click is seen and heard only if asked; no click without a tempo; another window moves, removes, empties and deletes while Live is open. Find out whether they still fail and why; do not loosen the tests to pass.
2. Screenshots at 1280x800, 1024x768, 390x844, 844x390, dark and light: song with both notes, long lyrics at "Foaie completă", moment, song without chart, text size 2, last step. Look at them and fix.
3. Then the independent review.

Decisions given for Live: which Live opens is decided once, when it opens (`lastView === 'tabla'` keeps the board's `LiveStage`); the place is kept in sessionStorage by row id and cleared on leaving; one press, held pedal, swipe or tap is one step; Space or Enter on a focused button must not change the step; neighbour steps are rendered hidden and unreachable; − / + changes the row, not the song; notes always above the chords; no board, Konva or sound engine loaded.

### Task 12: notes
- `createProgramFromPlan` keeps songs only today; moments must come in. An existing local chart is never replaced. `PlanPicker` replaces `handleImportToSetlistMaster`; importing must open Fir, not Tablă.
- `src/features/planning-center/texts.ts` exists (Task 14) with the "disabled" text; the server sends `source: 'disabled'` outside `NODE_ENV=development`.
- `keyHintFrom: 'plan'` exists on rows (Task 10) so copies of a plan keep the right wording.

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
