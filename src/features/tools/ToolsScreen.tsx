'use client'

import dynamic from 'next/dynamic'
import { MetronomeTool } from './MetronomeTool'
import { toolsTexts as t } from './texts'

const PianoTool = dynamic(() => import('./PianoTool').then((m) => ({ default: m.PianoTool })), {
  ssr: false,
  loading: () => <div className="min-h-[560px] rounded-[24px] bg-[#1F1F1D]" />,
})

/** What someone preparing a program would otherwise look for in another app. */
export function ToolsScreen() {
  return (
    <main className="mx-auto max-w-[1280px] px-4 py-6 sm:px-9 sm:py-9">
      <h1 className="text-[clamp(1.6rem,3vw,2.5rem)] font-extrabold tracking-[-0.035em]">{t.title}</h1>
      <p className="mb-6 mt-1 text-[15px] text-[#5C5A54]">{t.hint}</p>
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_330px]">
        <PianoTool />
        <MetronomeTool />
      </div>
    </main>
  )
}
