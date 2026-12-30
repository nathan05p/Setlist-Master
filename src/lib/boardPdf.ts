import type Konva from 'konva'
import type { CanvasLayer } from '@/types/canvas'
import { getLayerBounds, getLayersBounds, type Bounds } from '@/lib/boardGeometry'
import { pagesOf } from '@/lib/boardPages'
import { getBoardSongs, type LiveProgram } from '@/lib/boardSongs'
import type { Song } from '@/types/database'

export interface PdfOptions {
  /** 'pages' prints the A4 pages of the board as they are */
  layout: 'songs' | 'board' | 'pages'
  includeNotes: boolean
  includeChords: boolean
}

interface Section {
  title: string
  layers: CanvasLayer[]
  bounds: Bounds
}

const DPI = 200
const mm = (value: number) => Math.round((value / 25.4) * DPI)
const A4 = { short: 210, long: 297 }
const MARGIN = mm(14)
const HEADER = mm(11)
/** Pixels per board unit: 18-unit lyrics print at about 13 pt, and never below about 9 pt */
const IDEAL_SCALE = 2
const SMALLEST_SCALE = 1.4

const isFrame = (l: CanvasLayer) => l.type === 'SHAPE' && !!l.content?.isSongCard
const isConnector = (l: CanvasLayer) => /-arrow-\d+$/.test(l.id)
const isSetlistHeading = (l: CanvasLayer) => /^slb-.*-header$/.test(l.id)
const isAnnotation = (l: CanvasLayer) =>
  l.type === 'NOTE' || l.type === 'DRAWING' || (l.type === 'SHAPE' && !isFrame(l) && !isConnector(l))

function wanted(layers: CanvasLayer[], options: PdfOptions) {
  return layers.filter(
    (l) =>
      l.type !== 'AUDIO' &&
      (options.includeChords || l.type !== 'CHORD') &&
      (options.includeNotes || !isAnnotation(l))
  )
}

/** One section per song in playing order, then whatever else was drawn on the board. */
function splitBySong(program: LiveProgram, songs: Song[], options: PdfOptions): Section[] {
  const layers = wanted(program.layers, options).filter(
    (l) => !isFrame(l) && !isConnector(l) && !isSetlistHeading(l)
  )
  const placed = new Map(getBoardSongs(program.layers, songs).map((s) => [s.key, s]))
  const used = new Set<string>()
  const sections: Section[] = []

  for (const song of program.songs) {
    const own = placed.get(song.key)
    if (!own) continue
    const members = layers.filter((l) => {
      if (used.has(l.id)) return false
      if (own.layerIds.has(l.id)) return true
      const box = getLayerBounds(l)
      const cx = box.x + box.width / 2
      const cy = box.y + box.height / 2
      // Notes stuck beside a song are printed with it
      const inside =
        Math.abs(cx - own.bounds.x - own.bounds.width / 2) < own.bounds.width / 2 + 60 &&
        Math.abs(cy - own.bounds.y - own.bounds.height / 2) < own.bounds.height / 2 + 60
      return inside && ![...placed.values()].some((other) => other.layerIds.has(l.id))
    })
    members.forEach((l) => used.add(l.id))
    const bounds = getLayersBounds(members)
    if (bounds) sections.push({ title: song.title, layers: members, bounds })
  }

  const rest = layers.filter((l) => !used.has(l.id))
  const restBounds = getLayersBounds(rest)
  if (restBounds) sections.push({ title: 'Alte elemente de pe tablă', layers: rest, bounds: restBounds })
  return sections
}

/** Vertical stretches that a page break must not cut through. */
function solidRows(layers: CanvasLayer[]): [number, number][] {
  return layers
    .flatMap((l): [number, number][] => {
      const box = getLayerBounds(l)
      if (l.type === 'CHORD') return [[box.y, box.y + box.height + 12]]
      if (l.type !== 'TEXT') return [[box.y, box.y + box.height]]
      const lines = (l.content.text || '').split('\n')
      const lineHeight = box.height / lines.length
      const isHeading = /^\[.*\]$/.test(l.content.text || '')
      return lines.map((_: string, i: number) => [
        box.y + i * lineHeight,
        box.y + (i + 1) * lineHeight + (isHeading ? 24 : 0),
      ])
    })
    .sort((a, b) => a[0] - b[0])
}

function pageSlices({ bounds, layers }: Section, pageHeight: number): [number, number][] {
  const end = bounds.y + bounds.height
  const rows = solidRows(layers)
  const slices: [number, number][] = []
  let from = bounds.y
  while (end - from > pageHeight) {
    let cut = from + pageHeight
    for (let moved = true; moved; ) {
      const hit = rows.find(([top, bottom]) => top < cut - 0.5 && bottom > cut + 0.5)
      moved = !!hit && hit[0] > from
      if (hit && moved) cut = hit[0]
    }
    // A single element taller than a page can only be cut
    if (cut <= from + 1) cut = from + pageHeight
    slices.push([from, cut])
    from = cut
  }
  slices.push([from, end])
  return slices
}

async function loadFonts() {
  const sample = 'Aăâîșț'
  await Promise.all([
    ...['400', '500', '700', 'italic 400'].map((w) =>
      document.fonts.load(`${w} 24px "Plus Jakarta Sans"`, sample)
    ),
    document.fonts.load('700 24px "JetBrains Mono"', sample),
  ])
}

function newPage(landscape: boolean) {
  const canvas = document.createElement('canvas')
  canvas.width = mm(landscape ? A4.long : A4.short)
  canvas.height = mm(landscape ? A4.short : A4.long)
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#FFFFFF'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  return { canvas, ctx }
}

/**
 * Prints a board to A4 on white paper. `konvaLayer` must contain a node `#layer-<id>` for every
 * layer of the program, drawn in light colours.
 */
export async function createBoardPdf(
  konvaLayer: Konva.Layer,
  title: string,
  program: LiveProgram,
  songs: Song[],
  options: PdfOptions
): Promise<{ blob: Blob; pages: number }> {
  const [{ default: JsPDF }] = await Promise.all([import('jspdf'), loadFonts()])

  const draw = (
    ctx: CanvasRenderingContext2D,
    visible: Set<string>,
    area: Bounds,
    scale: number,
    x: number,
    y: number
  ) => {
    konvaLayer.getChildren().forEach((node) => {
      node.visible(visible.has(node.id().replace('layer-', '')))
    })
    konvaLayer.position({ x: -area.x, y: -area.y })
    const image = konvaLayer.toCanvas({
      x: 0,
      y: 0,
      width: area.width,
      height: area.height,
      pixelRatio: scale,
    })
    ctx.drawImage(image, x, y)
  }

  const pages: { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D; label: string }[] = []

  if (options.layout === 'pages') {
    const visible = new Set(wanted(program.layers, options).map((l) => l.id))
    for (const area of pagesOf(program.layers)) {
      const page = newPage(false)
      draw(page.ctx, visible, area, page.canvas.width / area.width, 0, 0)
      pages.push({ ...page, label: '' })
    }
  } else if (options.layout === 'board') {
    const layers = wanted(program.layers, options)
    const content = getLayersBounds(layers)
    if (content) {
      const area = { x: content.x - 12, y: content.y - 12, width: content.width + 24, height: content.height + 24 }
      const page = newPage(area.width > area.height)
      const w = page.canvas.width - MARGIN * 2
      const h = page.canvas.height - MARGIN * 2 - HEADER
      const scale = Math.min(w / area.width, h / area.height, IDEAL_SCALE)
      draw(
        page.ctx,
        new Set(layers.map((l) => l.id)),
        area,
        scale,
        MARGIN + (w - area.width * scale) / 2,
        MARGIN + HEADER
      )
      pages.push({ ...page, label: '' })
    }
  } else {
    for (const section of splitBySong(program, songs, options)) {
      const w = mm(A4.short) - MARGIN * 2
      const h = mm(A4.long) - MARGIN * 2 - HEADER
      // Chord pills start a little left of the lyrics
      const area = { ...section.bounds, x: section.bounds.x - 2, width: section.bounds.width + 4 }
      const byWidth = Math.min(IDEAL_SCALE, w / area.width)
      const onePage = Math.min(byWidth, h / (area.height + 4))
      const scale = onePage >= SMALLEST_SCALE ? onePage : byWidth
      const visible = new Set(section.layers.map((l) => l.id))
      for (const [top, bottom] of pageSlices({ ...section, bounds: area }, Math.floor(h / scale))) {
        const page = newPage(false)
        draw(page.ctx, visible, { ...area, y: top, height: Math.ceil(bottom - top) + 2 }, scale, MARGIN, MARGIN + HEADER)
        pages.push({ ...page, label: section.title })
      }
    }
  }

  if (pages.length === 0) throw new Error('Nu e încă nimic de exportat. Adaugă piese în program sau conținut pe tablă.')

  const pdf = new JsPDF({
    unit: 'mm',
    format: 'a4',
    orientation: pages[0].canvas.width > pages[0].canvas.height ? 'landscape' : 'portrait',
    compress: true,
  })
  pdf.setProperties({ title, creator: 'SetlistMaster' })
  pages.forEach(({ canvas, ctx, label }, i) => {
    ctx.fillStyle = '#5C5A54'
    ctx.textBaseline = 'top'
    ctx.font = `600 ${mm(3.4)}px "Plus Jakarta Sans", sans-serif`
    const number = `${i + 1} / ${pages.length}`
    const numberWidth = ctx.measureText(number).width
    ctx.fillText(number, canvas.width - MARGIN - numberWidth, MARGIN)
    const heading = label && pages[i - 1]?.label === label ? `${title} · ${label} (continuare)` : title
    // The pages of the board carry the name of the program themselves
    if (options.layout !== 'pages') ctx.fillText(heading, MARGIN, MARGIN, canvas.width - MARGIN * 2 - numberWidth - mm(6))

    const landscape = canvas.width > canvas.height
    const [w, h] = landscape ? [A4.long, A4.short] : [A4.short, A4.long]
    if (i > 0) pdf.addPage('a4', landscape ? 'landscape' : 'portrait')
    pdf.addImage(canvas.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, w, h)
  })
  return { blob: pdf.output('blob'), pages: pages.length }
}
