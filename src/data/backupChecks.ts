import { daysUntil } from '@/domain/program'
import { isRaw, type Raw, type SavedValue } from '@/lib/safeStorage'
import {
  BOARD_WIDGET_KEY,
  CANVAS_KEY,
  CLICK_KEY,
  HUB_KEY,
  LIBRARY_KEY,
  MAP_KEY,
  PREFS_KEY,
  PROGRAMS_KEY,
} from '@/lib/storageKeys'
import { isSavedCanvas } from '@/store/useCanvasStore'
import { isSavedPrograms } from './useProgramStore'

type Check = (value: unknown) => boolean

const isText: Check = (v) => typeof v === 'string'
const isNumber: Check = (v) => typeof v === 'number' && Number.isFinite(v)
const optional = (check: Check): Check => (v) => v === null || v === undefined || check(v)
const absentOr = (check: Check): Check => (v) => v === undefined || check(v)
const oneOf = (...values: string[]): Check => (v) => values.includes(v as string)
const listOf = (check: Check): Check => (v) => Array.isArray(v) && v.every(check)
/** Each named field passes its check; what else is there does not matter */
const shape = (fields: Record<string, Check>): Check => (v) =>
  isRaw(v) && Object.entries(fields).every(([name, check]) => check(v[name]))
const each = (check: Check, ...names: string[]) => Object.fromEntries(names.map((name) => [name, check]))
/** A list whose entries are told apart by their id */
const listById = (check: Check): Check => (v) =>
  listOf(check)(v) && new Set((v as Raw[]).map((entry) => entry.id)).size === (v as Raw[]).length

const isFormat = oneOf('letters', 'nashville', 'solfege')
const isDay: Check = (v) => isText(v) && isNumber(daysUntil(v as string, '2027-01-01'))

const ROW = { ...each(isText, 'id', 'note', 'transitionAfter'), pcoItemId: optional(isText) }
const isSongRow = shape({
  ...ROW,
  kind: oneOf('song'),
  songId: isText,
  transpose: isNumber,
  bpm: optional(isNumber),
  keyHint: optional(isText),
})
const isMoment = shape({ ...ROW, kind: oneOf('moment'), title: isText, durationSec: optional(isNumber) })

const isProgram = shape({
  ...each(isText, 'id', 'title', 'details', 'createdAt', 'updatedAt'),
  date: optional(isDay),
  lastOpenedAt: optional(isText),
  source: optional(shape(each(isText, 'serviceTypeId', 'planId'))),
  metronome: optional(shape({ bpm: isNumber, meter: isText })),
  items: listById((row) => isSongRow(row) || isMoment(row)),
})

const isSong = shape({
  ...each(isText, 'id', 'title', 'original_key', 'chart', 'notes'),
  ...each(optional(isText), 'time_signature', 'arrangement', 'theme', 'track_url', 'display_format', 'created_at', 'updated_at'),
  ...each(optional(isNumber), 'tempo', 'transpose_steps'),
  pco: optional(shape({ songId: isText, arrangementId: optional(isText), chartSnapshot: isText })),
})

const LAYER_TEXTS = ['text', 'chord', 'songKey', 'shownAs', 'shownIn', 'display_format', 'shapeType', 'name', 'audioId']
const LAYER_LOOKS = ['fill', 'fillDark', 'stroke', 'strokeDark', 'color', 'fontFamily', 'fontStyle']
const isLayer = shape({
  ...each(isText, 'id', 'song_id', 'type'),
  ...each(optional(isText), 'groupId', 'placementId', 'songRef', 'programItemId', 'chartStamp'),
  ...each(optional(isNumber), 'x', 'y', 'width', 'height', 'rotation', 'z_index'),
  content: shape({
    ...each(optional(isText), ...LAYER_TEXTS, ...LAYER_LOOKS),
    ...each(optional(isNumber), 'fontSize', 'lineHeight', 'strokeWidth', 'duration', 'volume', 'playbackRate'),
    ...each(optional(listOf(optional(isNumber))), 'points', 'peaks'),
  }),
})

const isCanvas = shape({
  layers: listOf(isLayer),
  dockConfig: absentOr(shape({ ...each(optional(isNumber), 'x', 'y'), ...each(isText, 'orientation', 'edge') })),
  boardKey: absentOr(isText),
  boardTranspose: absentOr(isNumber),
  boardDisplayFormat: absentOr(isFormat),
  backgroundStyle: absentOr(isText),
})

const ENTRY = { ...each(isText, 'id', 'title') }
const isHub = shape({
  documents: absentOr(listOf(shape({ ...ENTRY, ...each(optional(isText), 'category', 'content', 'author') }))),
  scores: absentOr(
    listOf(shape({ ...ENTRY, ...each(optional(isText), 'songKey', 'meter', 'chordPro'), bpm: optional(isNumber) }))
  ),
  audioAssets: absentOr(
    listOf(
      shape({
        ...ENTRY,
        ...each(optional(isText), 'kind', 'songKey', 'instrument', 'dataUrl'),
        ...each(optional(isNumber), 'bpm', 'durationSec'),
      })
    )
  ),
  contacts: absentOr(listOf(shape(each(isText, 'id', 'name')))),
  threads: absentOr(listOf(shape({ ...ENTRY, memberIds: listOf(isText), messages: listOf(isRaw) }))),
})

const CLICK_NUMBERS = ['bpm', 'numerator', 'denominator', 'swing', 'bars', 'durationSeconds', 'countInBars', 'endSilenceSeconds', 'rampEndBpm', 'masterVolume']
const isClick = shape({
  ...each(isNumber, ...CLICK_NUMBERS),
  subdivision: isNumber,
  accents: listOf(isNumber),
  ...each(shape({ sound: isText, ...each(isNumber, 'pitch', 'volume') }), 'accentVoice', 'normalVoice', 'countInVoice'),
})

/** What each screen reads from its data, so that nothing accepted here can break one later */
export const ACCEPTS: Record<string, (value: SavedValue) => boolean> = {
  [PROGRAMS_KEY]: (value) => isSavedPrograms(value) && listById(isProgram)(value.state.programs),
  [LIBRARY_KEY]: ({ state }) =>
    listById(isSong)(state.songs) &&
    absentOr((v) => isRaw(v) && Object.values(v).every(listOf(isText)))(state.customDraggables),
  [CANVAS_KEY]: (value) => isSavedCanvas(value) && isCanvas(value.state),
  [HUB_KEY]: ({ state }) => isHub(state),
  [BOARD_WIDGET_KEY]: ({ state }) => isRaw(state.byBoard) && Object.values(state.byBoard).every(isRaw),
  [PREFS_KEY]: ({ state }) =>
    shape({
      format: absentOr(isFormat),
      liveLevel: absentOr(oneOf('notite', 'acorduri', 'foaie')),
      liveFontScale: absentOr(isNumber),
      clickSound: absentOr((v) => typeof v === 'boolean'),
    })(state),
  [CLICK_KEY]: ({ state }) =>
    shape({ config: isClick, presets: listOf(shape({ ...each(isText, 'id', 'name'), config: isClick })) })(state),
  [MAP_KEY]: ({ state }) =>
    isRaw(state.places) &&
    Object.values(state.places).every(shape(each(isNumber, 'x', 'y'))) &&
    listById(shape(each(isText, 'id', 'title')))(state.groups) &&
    listOf(shape(each(isText, 'from', 'to')))(state.links),
}
