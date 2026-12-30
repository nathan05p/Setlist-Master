import type { ProgramSong } from '@/domain/program'
import { cn } from '@/lib/utils'
import type { BoardLayout } from './useBoardStep'

const WIDTH = 150
const HEIGHT = 66
const GAP = 26
const MOST = 5
const EASE = 'cubic-bezier(0.22,1,0.36,1)'
const LINES = ['82%', '64%', '74%', '58%', '80%', '66%']
/** A page of A4, small enough for the next one to be seen under it */
const PAGE = { width: 104, height: 147, gap: 14 }

/** The songs as cards on the board; they glide to their new places when the direction changes. */
export function ArrangePreview({ rows, direction }: { rows: ProgramSong[]; direction: BoardLayout }) {
  const shown = rows.slice(0, MOST)
  const isAcross = direction === 'horizontal'
  const isA4 = direction === 'a4'
  const size = isA4 ? PAGE : { width: WIDTH, height: HEIGHT, gap: GAP }
  const length = shown.length * (WIDTH + GAP) - GAP
  const placeOf = (i: number) =>
    isAcross
      ? `translate3d(calc(max(20px, 50cqw - ${length / 2}px) + ${i * (WIDTH + GAP)}px), calc(50cqh - ${HEIGHT / 2}px), 0)`
      : `translate3d(calc(50cqw - ${size.width / 2}px), ${16 + i * (size.height + size.gap)}px, 0)`

  return (
    <div
      aria-hidden="true"
      className="absolute inset-0 overflow-hidden bg-[#FDFCFA] bg-[radial-gradient(#D5D2C8_1px,transparent_1px)] bg-[length:14px_14px] [container-type:size]"
    >
      {/* The sheet that a vertical arrangement reads like */}
      <span
        className={cn(
          'absolute inset-y-0 left-1/2 w-[206px] -translate-x-1/2 border-x border-[#DFDDD5] bg-[#F0EDE6] transition-[opacity,transform] duration-500 motion-reduce:transition-none',
          isAcross ? 'scale-x-150 opacity-0' : isA4 ? 'opacity-0' : 'opacity-100'
        )}
      />
      {shown.map(({ item, song, key }, i) => (
        <div
          key={item.id}
          className="absolute left-0 top-0 transition-[transform,width,height] duration-500 motion-reduce:transition-none"
          style={{ width: size.width, height: size.height, transform: placeOf(i), transitionDelay: `${i * 45}ms`, transitionTimingFunction: EASE }}
        >
          <div
            className="rise h-full overflow-hidden rounded-xl border border-[#D6D3C9] bg-white p-3 shadow-[0_10px_20px_-14px_rgba(26,26,24,0.6)]"
            style={{ animationDelay: `${160 + i * 60}ms` }}
          >
            <p className="flex items-center gap-1.5 text-[12px] font-extrabold leading-none text-[#1A1A18]">
              <span className="tabular-nums text-[#8E7334]">{i + 1}</span>
              <span className="min-w-0 flex-1 truncate py-0.5">{song.title}</span>
              <span className="text-[#354659]">{key}</span>
            </p>
            {LINES.map((width) => (
              <span key={width} className="mt-2 block h-[5px] rounded-full bg-[#E4E1D9]" style={{ width }} />
            ))}
          </div>
          {i < rows.length - 1 && (
            <>
              <Arrow className={cn('left-full top-1/2 -translate-y-1/2', !isAcross && 'opacity-0')} />
              <Arrow className={cn('left-1/2 top-full -translate-x-1/2 rotate-90', (isAcross || isA4) && 'opacity-0')} />
            </>
          )}
        </div>
      ))}
      <span
        className={cn(
          'absolute inset-y-0 right-0 w-20 bg-gradient-to-l from-[#FDFCFA] to-transparent transition-opacity duration-500',
          (!isAcross || rows.length < 3) && 'opacity-0'
        )}
      />
    </div>
  )
}

function Arrow({ className }: { className: string }) {
  return (
    <svg
      viewBox="2 2 26 26"
      width={GAP}
      height={GAP}
      fill="none"
      stroke="#8BA5BE"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn('absolute transition-opacity duration-300 motion-reduce:transition-none', className)}
    >
      <path d="M7 15h16m-5-5 5 5-5 5" />
    </svg>
  )
}
