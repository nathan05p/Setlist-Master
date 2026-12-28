'use client'

import { useEffect } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import {
  ChevronLeft,
  ChevronRight,
  FileMusic,
  FileText,
  Music,
  Settings,
  Sliders,
  Timer,
} from 'lucide-react'
import { moreHref, type MoreSection } from '@/features/shell/routes'
import { useWorkspaceStore } from '@/store/useWorkspaceStore'
import { AccountPanel } from './AccountPanel'
import { AudioSection } from './AudioSection'
import { DawSection } from './DawSection'
import { DocumentsSection } from './DocumentsSection'
import { ScoresSection } from './ScoresSection'
import { moreTexts as t } from './texts'

const SECTIONS: { id: MoreSection; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'partituri', icon: FileMusic },
  { id: 'audio', icon: Music },
  { id: 'documente', icon: FileText },
  { id: 'click', icon: Timer },
  { id: 'opendaw', icon: Sliders },
  { id: 'setari', icon: Settings },
]

const PAGE = 'mx-auto max-w-[1180px] px-5 py-6 sm:px-9 sm:py-9'

export function MoreScreen() {
  const wanted = useSearchParams().get('sectiune')
  const section = SECTIONS.find((s) => s.id === wanted)?.id

  if (!section || section === 'click') {
    return (
      <main className={PAGE}>
        <h1 className="mb-6 text-[clamp(1.8rem,3vw,2.5rem)] font-extrabold tracking-[-0.035em]">
          {t.title}
        </h1>
        <AccountPanel />
        <SectionList />
        {section === 'click' && <ClickSection />}
      </main>
    )
  }

  const back = (
    <Link
      href={moreHref()}
      className="-ml-2 inline-flex h-11 items-center gap-1 rounded-xl px-2 text-[14px] font-bold text-[#354659] hover:bg-[#ECE9E2]"
    >
      <ChevronLeft aria-hidden="true" className="h-4 w-4" />
      {t.title}
    </Link>
  )

  if (section === 'opendaw') {
    return (
      <main className="flex h-full flex-col">
        <div className="shrink-0 border-b border-[#DFDDD5] px-5">{back}</div>
        <div className="min-h-0 flex-1 overflow-auto">
          <DawSection />
        </div>
      </main>
    )
  }

  return (
    <main className={PAGE}>
      <div className="mb-3">{back}</div>
      {section === 'documente' && <DocumentsSection />}
      {section === 'audio' && <AudioSection />}
      {section === 'partituri' && <ScoresSection />}
      {section === 'setari' && (
        <>
          <h1 className="mb-6 text-[28px] font-extrabold tracking-[-0.03em]">
            {t.sections.setari.label}
          </h1>
          <AccountPanel />
        </>
      )}
    </main>
  )
}

function SectionList() {
  return (
    <ul className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {SECTIONS.map(({ id, icon: Icon }) => (
        <li key={id}>
          <Link
            href={moreHref(id)}
            className="flex min-h-[76px] items-center gap-4 rounded-[20px] border border-[#DFDDD5] bg-[#FAF9F6] px-5 py-3 transition-colors hover:border-[#354659]"
          >
            <Icon aria-hidden="true" className="h-5 w-5 shrink-0 text-[#354659]" />
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-extrabold">{t.sections[id].label}</span>
              <span className="block text-[13px] text-[#5C5A54]">{t.sections[id].hint}</span>
            </span>
            <ChevronRight aria-hidden="true" className="h-4 w-4 shrink-0 text-[#6C6961]" />
          </Link>
        </li>
      ))}
    </ul>
  )
}

/** The generator is a dialog mounted by the app shell; here it only follows the address. */
function ClickSection() {
  const router = useRouter()

  useEffect(() => {
    const { setClickModalOpen } = useWorkspaceStore.getState()
    setClickModalOpen(true)
    const unsubscribe = useWorkspaceStore.subscribe((now, before) => {
      if (before.isClickModalOpen && !now.isClickModalOpen) router.replace(moreHref())
    })
    return () => {
      unsubscribe()
      setClickModalOpen(false)
    }
  }, [router])

  return null
}
