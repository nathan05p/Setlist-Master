'use client'

import dynamic from 'next/dynamic'
import { Lock, Sparkles } from 'lucide-react'
import { useAuthStore } from '@/store/useAuthStore'
import { dawTexts as t } from './texts'

const StudioDaw = dynamic(
  () => import('@/components/daw/StudioDaw').then((m) => ({ default: m.StudioDaw })),
  { ssr: false }
)

export function DawSection() {
  const { currentAccount, toggleVip } = useAuthStore()

  if (currentAccount?.isVip) return <StudioDaw />

  return (
    <div className="flex min-h-full items-center justify-center p-6 sm:p-10">
      <div className="max-w-[520px] rounded-[28px] bg-[#1F1F1D] p-8 text-center text-[#FAF9F6] sm:p-10">
        <div className="mx-auto mb-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#8E7334]/20 text-[#D9CCA8]">
          <Lock aria-hidden="true" className="h-5 w-5" />
        </div>
        <p className="text-[13px] font-bold text-[#D9CCA8]">{t.badge}</p>
        <h1 className="mt-2 text-[28px] font-extrabold tracking-[-0.03em]">{t.title}</h1>
        <p className="mt-3 text-[15px] leading-relaxed text-[#C8C5BA]">{t.description}</p>
        <button
          type="button"
          onClick={() => toggleVip(true)}
          className="mt-7 inline-flex h-12 items-center gap-2 rounded-full bg-[#D9CCA8] px-7 text-[14px] font-bold text-[#1F1F1D] transition-colors hover:bg-[#FAF9F6]"
        >
          <Sparkles aria-hidden="true" className="h-4 w-4" />
          {t.activate}
        </button>
      </div>
    </div>
  )
}
