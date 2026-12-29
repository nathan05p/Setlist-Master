import { cn } from '@/lib/utils'

/** The mark of a row on the thread: the number of a song, or a dot for a moment */
export function ThreadNode({ order, isOpen = false }: { order?: number; isOpen?: boolean }) {
  return (
    <span aria-hidden="true" className="relative flex w-10 shrink-0 justify-center sm:w-12">
      {order ? (
        <span
          className={cn(
            'flex h-8 w-8 items-center justify-center rounded-full border-[1.5px] text-[14px] font-extrabold tabular-nums transition-colors',
            isOpen
              ? 'border-[#354659] bg-[#354659] text-[#FAF9F6]'
              : 'border-[#B9B5A8] bg-[#F5F4F0] text-[#4A4944]'
          )}
        >
          {order}
        </span>
      ) : (
        <span
          className={cn(
            'h-3 w-3 rounded-full border-[1.5px] transition-colors',
            isOpen ? 'border-[#354659] bg-[#354659]' : 'border-[#8A877C] bg-[#F5F4F0]'
          )}
        />
      )}
    </span>
  )
}
