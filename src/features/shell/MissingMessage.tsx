import Link from 'next/link'

interface MissingMessageProps {
  title: string
  hint: string
  href: string
  linkLabel: string
}

/** Shown when an address leads to something that is not on this device. */
export function MissingMessage({ title, hint, href, linkLabel }: MissingMessageProps) {
  return (
    <main className="flex h-full flex-col items-center justify-center px-6 text-center">
      <h1 className="text-[clamp(1.6rem,3vw,2.1rem)] font-extrabold tracking-[-0.03em]">
        {title}
      </h1>
      <p className="mt-2 max-w-[42ch] text-[15px] leading-relaxed text-[#5C5A54]">{hint}</p>
      <Link
        href={href}
        className="mt-6 inline-flex h-11 items-center rounded-full bg-[#1F1F1D] px-6 text-[14px] font-bold text-[#FAF9F6] transition-colors hover:bg-[#354659]"
      >
        {linkLabel}
      </Link>
    </main>
  )
}
