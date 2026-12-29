import { useEffect, useState, type RefObject } from 'react'
import { ChevronDown } from 'lucide-react'

interface MoreBelowProps {
  sheetRef: RefObject<HTMLElement | null>
  /** An empty mark after all that is on the sheet */
  endRef: RefObject<HTMLElement | null>
}

/**
 * Says that the sheet goes on below what is seen. The browser tells when its end comes into view or
 * goes out of it, for any reason, so nothing is done while it scrolls.
 */
export function MoreBelow({ sheetRef, endRef }: MoreBelowProps) {
  const [hasMore, setHasMore] = useState(false)

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setHasMore(!entry.isIntersecting), { root: sheetRef.current })
    observer.observe(endRef.current!)
    return () => observer.disconnect()
  }, [sheetRef, endRef])

  if (!hasMore) return null
  return (
    <div
      aria-hidden="true"
      data-testid="live-more"
      className="pointer-events-none absolute inset-x-0 bottom-0 flex h-12 items-end justify-center bg-gradient-to-t from-[var(--stage)] from-15% to-transparent md:short:h-8"
    >
      <ChevronDown className="h-7 w-7 md:short:h-6 md:short:w-6" strokeWidth={2.5} />
    </div>
  )
}
