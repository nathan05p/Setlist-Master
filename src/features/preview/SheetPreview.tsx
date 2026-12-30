import { memo } from 'react'
import type { LibrarySong, Program } from '@/domain/model'
import { transposeKeyName } from '@/lib/chordEngine'
import { cn } from '@/lib/utils'

const LINES = 11
const short = (text: string, most: number) => (text.length > most ? `${text.slice(0, most - 1).trimEnd()}…` : text)

interface SheetPreviewProps {
  program: Program
  songs: LibrarySong[]
  className?: string
}

/** The program as the A4 page that Fir is: its order, from top to bottom. */
export const SheetPreview = memo(function SheetPreview({ program, songs, className }: SheetPreviewProps) {
  const rows = program.items.flatMap((item) => {
    if (item.kind === 'moment') return [{ id: item.id, title: item.title, key: '', isSong: false }]
    const song = songs.find((s) => s.id === item.songId)
    return song ? [{ id: item.id, title: song.title, key: transposeKeyName(song.original_key, item.transpose), isSong: true }] : []
  })

  return (
    <svg
      viewBox="0 0 210 297"
      preserveAspectRatio="xMidYMin slice"
      aria-hidden="true"
      className={cn('bg-[#FDFCFA]', className)}
    >
      <text x="18" y="33" fontSize="14.5" fontWeight="800" letterSpacing="-0.4" fill="#1A1A18">
        {short(program.title, 23)}
      </text>
      <line x1="18" x2="192" y1="44" y2="44" stroke="#DFDDD5" />
      {rows.slice(0, LINES).map((row, i) => (
        <g key={row.id} transform={`translate(0 ${64 + i * 20.5})`}>
          <circle cx="21" cy="-3.2" r={row.isSong ? 2.6 : 1.6} fill={row.isSong ? '#354659' : '#B5B2A7'} />
          {i < Math.min(rows.length, LINES) - 1 && <line x1="21" x2="21" y1="2" y2="14.5" stroke="#C9C6BC" />}
          <text x="31" fontSize="9.6" fontWeight={row.isSong ? 700 : 400} fill={row.isSong ? '#1A1A18' : '#6C6961'}>
            {short(row.title, 26)}
          </text>
          {row.key && (
            <text x="192" textAnchor="end" fontSize="9.6" fontWeight="800" fill="#354659">
              {row.key}
            </text>
          )}
        </g>
      ))}
      {rows.length === 0 &&
        [0, 1, 2, 3, 4].map((i) => (
          <line key={i} x1="18" x2={170 - i * 18} y1={66 + i * 20} y2={66 + i * 20} stroke="#E4E1D9" strokeWidth="4" strokeLinecap="round" />
        ))}
    </svg>
  )
})
