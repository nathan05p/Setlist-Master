'use client'

import { memo, useMemo } from 'react'
import { useShallow } from 'zustand/react/shallow'
import type { LibrarySong, Program } from '@/domain/model'
import { songsForProgram } from '@/domain/program'
import { chordPillWidth, getLayersBounds } from '@/lib/boardGeometry'
import { isHiddenOnPages, pagesOf } from '@/lib/boardPages'
import { createChordLabeler, keyRowsOf } from '@/lib/boardSongs'
import { cn } from '@/lib/utils'
import { useCanvasStore } from '@/store/useCanvasStore'
import type { CanvasLayer } from '@/types/canvas'

/** Enough to recognise a board, and quick to draw when it holds a whole service */
const MOST = 500

interface BoardPreviewProps {
  program: Program
  songs: LibrarySong[]
  /** How much of the board is seen, in its own pixels */
  span?: number
  className?: string
}

/** The board of a program as a small picture, without loading the drawing engine. */
export const BoardPreview = memo(function BoardPreview({ program, songs, span = 1000, className }: BoardPreviewProps) {
  const layers = useCanvasStore(useShallow((s) => s.layers.filter((l) => l.song_id === program.id)))
  const { boardKey, boardTranspose, boardDisplayFormat } = useCanvasStore(
    useShallow((s) => ({
      boardKey: s.boardKey,
      boardTranspose: s.boardTranspose,
      boardDisplayFormat: s.boardDisplayFormat,
    }))
  )
  const rows = useMemo(() => songsForProgram(program, songs), [program, songs])

  const picture = useMemo(() => {
    const pages = pagesOf(layers)
    const bounds = pages[0] ?? getLayersBounds(layers)
    if (!bounds) return null
    const labelOf = createChordLabeler(layers, {
      songs,
      rows: keyRowsOf(rows),
      activeSongId: null,
      board: { boardKey, boardTranspose, boardDisplayFormat },
    })
    const width = Math.min(bounds.width + 80, span)
    return {
      box: [bounds.x - 40, bounds.y - 40, width, width * 0.6].join(' '),
      pages: pages.slice(0, 2),
      shapes: layers
        .filter((l) => !isHiddenOnPages(l))
        .filter((l) => l.x < bounds.x + span && l.y < bounds.y + span * 1.2)
        .sort((a, b) => a.z_index - b.z_index)
        .slice(0, MOST)
        .map((l) => <Shape key={l.id} layer={l} label={l.type === 'CHORD' || l.type === 'TEXT' ? labelOf(l) : ''} />),
    }
  }, [layers, songs, rows, boardKey, boardTranspose, boardDisplayFormat, span])

  return (
    <div
      aria-hidden="true"
      className={cn(
        'overflow-hidden bg-[#FDFCFA] bg-[radial-gradient(#D5D2C8_1px,transparent_1px)] bg-[length:14px_14px]',
        className
      )}
    >
      {picture ? (
        <svg viewBox={picture.box} preserveAspectRatio="xMinYMin slice" className="h-full w-full">
          {picture.pages.map((page) => (
            <rect key={page.y} {...page} rx={4} fill="#FFFFFF" stroke="#D6D3C9" strokeWidth={2} />
          ))}
          {picture.shapes}
        </svg>
      ) : (
        // Nothing is drawn yet: its songs, waiting to be placed
        <div className="flex flex-wrap content-start gap-2 p-4">
          {rows.slice(0, 6).map(({ item, song, key }) => (
            <span
              key={item.id}
              className="max-w-full truncate rounded-xl border border-dashed border-[#A9A69B] bg-[#FDFCFA] px-3 py-2 text-[13px] font-semibold text-[#5C5A54]"
            >
              {song.title}
              {key && <b className="ml-2 text-[#354659]">{key}</b>}
            </span>
          ))}
        </div>
      )}
    </div>
  )
})

function Shape({ layer, label }: { layer: CanvasLayer; label: string }) {
  const { type, content } = layer
  const x = layer.x || 0
  const y = layer.y || 0
  const w = layer.width ?? 0
  const h = layer.height ?? 0
  const turn = layer.rotation ? `rotate(${layer.rotation} ${x} ${y})` : undefined

  if (type === 'TEXT') {
    const size = content.fontSize || 18
    const leading = size * (content.lineHeight || 1.6)
    return (
      <text
        transform={turn}
        fontSize={size}
        fontWeight={/bold/.test(content.fontStyle ?? '') ? 700 : 400}
        fill={content.fill || '#1A1A18'}
      >
        {String(label || content.text || '').split('\n').map((line, i) => (
          <tspan key={i} x={x} y={y + leading * i + leading / 2 + size * 0.35}>
            {line}
          </tspan>
        ))}
      </text>
    )
  }
  if (type === 'CHORD') {
    const size = content.fontSize || 22
    const text = label || content.chord || ''
    return (
      <g transform={turn}>
        <rect
          x={x - 8}
          y={y - 4}
          width={chordPillWidth(text, size)}
          height={size * 1.45}
          rx={10}
          fill="#EAEDF0"
          stroke="#C5CDD5"
        />
        <text x={x} y={y + size * 0.88} fontSize={size} fontWeight={700} fontFamily="var(--font-mono), monospace" fill="#354659">
          {text}
        </text>
      </g>
    )
  }
  if (type === 'NOTE') {
    return (
      <g transform={turn}>
        <rect x={x} y={y} width={w || 180} height={h || 160} rx={14} fill={content.fill || '#FEF08A'} />
        <text x={x + 12} y={y + 28} fontSize={content.fontSize || 14} fill="#1f2937">
          {String(content.text || '').split('\n')[0].slice(0, 24)}
        </text>
      </g>
    )
  }
  if (type === 'DRAWING') {
    if (content.isEraser) return null
    return (
      <polyline
        transform={`translate(${x} ${y})`}
        points={(content.points || []).join(' ')}
        fill="none"
        stroke={content.stroke || '#1e293b'}
        strokeWidth={content.strokeWidth || 4}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    )
  }
  if (type === 'SHAPE') {
    const paint = { fill: content.fill || 'transparent', stroke: content.stroke || '#1e293b', strokeWidth: content.strokeWidth || 2.5 }
    const box = { x: Math.min(x, x + w), y: Math.min(y, y + h), width: Math.abs(w), height: Math.abs(h) }
    if (content.shapeType === 'ellipse') {
      return <ellipse transform={turn} cx={x + w / 2} cy={y + h / 2} rx={box.width / 2} ry={box.height / 2} {...paint} />
    }
    if (content.shapeType === 'arrow') {
      return <line transform={turn} x1={x} y1={y} x2={x + w} y2={y + h} {...paint} strokeLinecap="round" />
    }
    return <rect transform={turn} {...box} rx={content.cornerRadius ?? 12} {...paint} />
  }
  if (type === 'AUDIO') return <rect x={x} y={y} width={w || 320} height={h || 120} rx={14} fill="#E6EBF0" />
  return null
}
