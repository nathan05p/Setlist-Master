'use client'

import React, { useRef, useState } from 'react'
import { SlidersHorizontal, Radio, Music2 } from 'lucide-react'
import { ScrollReveal } from './LandingMotion'

interface StudioLiveSplitProps {
  rootRef?: React.RefObject<HTMLElement | null>
  onOpenStudio: () => void
}

/**
 * Interactive STUDIO | LIVE split comparison matching the exact Light & Dark canvas modes.
 */
export function StudioLiveSplit({ rootRef, onOpenStudio }: StudioLiveSplitProps) {
  const [splitPct, setSplitPct] = useState(52)
  const [dragging, setDragging] = useState(false)
  const trackRef = useRef<HTMLDivElement | null>(null)

  const updateSplit = (clientX: number) => {
    const el = trackRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    const pct = ((clientX - rect.left) / rect.width) * 100
    setSplitPct(Math.max(12, Math.min(88, pct)))
  }

  return (
    <section
      id="comparatie"
      className="relative bg-[#1F1F1D] text-[#FAF9F6] overflow-hidden border-y border-white/10"
    >
      {/* Subtle architectural concentric ring */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[880px] h-[880px] rounded-full border border-[#FAF9F6]/[0.05]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[620px] h-[620px] rounded-full border border-[#8BA5BE]/[0.08]"
      />

      <div className="relative z-10 mx-auto w-full max-w-[1220px] px-6 sm:px-10 py-20 sm:py-28">
        <ScrollReveal rootRef={rootRef}>
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-12">
            <div>
              <span className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.14em] text-[#8BA5BE] mb-4">
                <span className="w-1.5 h-1.5 rounded-full bg-[#8E7334]" />
                Studio vs Scenă
              </span>
              <h2 className="text-[clamp(2rem,4.2vw,3.4rem)] font-extrabold leading-[1.04] tracking-[-0.035em]">
                Același program.{' '}
                <span className="text-[#8BA5BE]">Două moduri clare.</span>
              </h2>
            </div>

            <div className="flex items-center gap-2 self-start lg:self-end shrink-0">
              <button
                type="button"
                onClick={() => setSplitPct(84)}
                className="whitespace-nowrap shrink-0 px-3.5 py-2 rounded-full text-[11px] font-bold uppercase tracking-[0.08em] border border-white/18 bg-white/[0.06] hover:bg-[#FAF9F6] hover:text-[#1F1F1D] transition-colors"
              >
                Studio
              </button>
              <button
                type="button"
                onClick={() => setSplitPct(50)}
                className="whitespace-nowrap shrink-0 px-3.5 py-2 rounded-full text-[11px] font-bold uppercase tracking-[0.08em] border border-[#8BA5BE]/50 bg-[#354659] text-[#FAF9F6] hover:bg-[#43586F] transition-colors"
              >
                50 / 50
              </button>
              <button
                type="button"
                onClick={() => setSplitPct(16)}
                className="whitespace-nowrap shrink-0 px-3.5 py-2 rounded-full text-[11px] font-bold uppercase tracking-[0.08em] border border-[#8E7334]/55 bg-[#8E7334]/20 text-[#D9CCA8] hover:bg-[#8E7334] hover:text-[#FAF9F6] transition-colors"
              >
                Live
              </button>
            </div>
          </div>
        </ScrollReveal>

        {/* Interactive Split Frame */}
        <ScrollReveal rootRef={rootRef} delayMs={80}>
          <div
            ref={trackRef}
            onPointerDown={(e) => {
              setDragging(true)
              e.currentTarget.setPointerCapture(e.pointerId)
              updateSplit(e.clientX)
            }}
            onPointerMove={(e) => {
              if (!dragging) return
              updateSplit(e.clientX)
            }}
            onPointerUp={() => setDragging(false)}
            onPointerCancel={() => setDragging(false)}
            className="relative w-full h-[390px] sm:h-[440px] rounded-[26px] overflow-hidden border border-white/14 select-none touch-none cursor-ew-resize shadow-[0_32px_72px_-20px_rgba(0,0,0,0.65)]"
            role="slider"
            aria-label="Compară modul Studio cu modul Live"
            aria-valuemin={12}
            aria-valuemax={88}
            aria-valuenow={Math.round(splitPct)}
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'ArrowLeft') setSplitPct((p) => Math.max(12, p - 6))
              if (e.key === 'ArrowRight') setSplitPct((p) => Math.min(88, p + 6))
            }}
          >
            {/* RIGHT / BASE LAYER: DARK LIVE STAGE */}
            <div className="absolute inset-0 z-0 bg-[#141413] text-[#FAF9F6] p-7 sm:p-12 flex flex-col justify-between">
              <div className="relative flex items-center justify-between gap-4">
                <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.14em] text-[#8BA5BE]">
                  <Radio className="w-3.5 h-3.5" />
                  Mod Live · Scenă
                </div>
                <span className="font-mono text-[11px] text-[#C8C5BA] px-3 py-1 rounded-full bg-white/[0.06] border border-white/12">
                  BAR 17 · REPRIZĂ
                </span>
              </div>

              <div className="relative my-auto flex flex-col md:flex-row md:items-end justify-between gap-6">
                <div>
                  <p className="text-[11.5px] uppercase tracking-[0.14em] text-[#D9CCA8] font-bold mb-2">
                    Refren · 4/4
                  </p>
                  <p className="text-[clamp(2rem,4.6vw,3.6rem)] font-extrabold leading-[1.02] tracking-[-0.035em] text-[#FAF9F6]">
                    Cât de mare ești
                  </p>
                  <div className="mt-5 flex flex-wrap items-center gap-2.5 font-mono text-[17px] sm:text-[20px] font-bold">
                    {['G', 'Em7', 'C', 'D'].map((ch, i) => (
                      <span
                        key={ch}
                        className={
                          i === 0
                            ? 'px-4 py-1.5 rounded-xl bg-[#8BA5BE] text-[#141413]'
                            : 'px-4 py-1.5 rounded-xl bg-white/[0.07] border border-white/14 text-[#FAF9F6]'
                        }
                      >
                        {ch}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="flex md:flex-col items-baseline md:items-end gap-4 md:gap-1 font-mono tabular-nums">
                  <span className="text-[48px] sm:text-[68px] font-bold leading-none text-[#FAF9F6]">
                    72
                  </span>
                  <span className="text-[11.5px] uppercase tracking-[0.14em] text-[#8BA5BE]">
                    BPM · KEY G
                  </span>
                </div>
              </div>

              <div className="relative grid grid-cols-4 gap-2.5">
                {[1, 2, 3, 4].map((b) => (
                  <div
                    key={b}
                    className="h-2 rounded-full"
                    style={{
                      background:
                        b === 1
                          ? '#FAF9F6'
                          : b === 2
                            ? '#8BA5BE'
                            : 'rgba(255,255,255,0.12)',
                    }}
                  />
                ))}
              </div>
            </div>

            {/* LEFT / CLIPPED LAYER: LIGHT STUDIO CANVAS */}
            <div
              className="absolute inset-0 z-20 bg-[#F5F4F0] text-[#1A1A18] p-7 sm:p-12 flex flex-col justify-between sl-grid-paper"
              style={{ clipPath: `inset(0 ${100 - splitPct}% 0 0)` }}
            >
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.14em] text-[#354659]">
                  <Music2 className="w-3.5 h-3.5" />
                  Studio · Editare
                </div>
                <span className="font-mono text-[11px] text-[#6C6961] px-3 py-1 rounded-full border border-[#DFDDD5] bg-[#FAF9F6]">
                  Duminică · 3 piese
                </span>
              </div>

              <div className="my-auto max-w-[420px]">
                <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#706E67] mb-2">
                  Structură & Versuri
                </p>
                <p className="text-[clamp(1.85rem,3.6vw,3rem)] font-extrabold leading-[1.03] tracking-[-0.03em] text-[#1A1A18]">
                  Cât de mare ești
                </p>
                <div className="mt-4 space-y-2">
                  <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#DFDDD5] text-[13px]">
                    <span className="font-bold text-[#354659]">Strofa 1</span>
                    <span className="font-mono text-[#6C6961]">G · Em7 · C · D</span>
                  </div>
                  <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[#EFF1F4] border border-[#354659]/25 text-[13px]">
                    <span className="font-bold text-[#354659]">Refren</span>
                    <span className="font-mono text-[#1A1A18] font-bold">G · D · Em7 · C</span>
                  </div>
                  <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#DFDDD5] text-[13px]">
                    <span className="font-bold text-[#6C6961]">Bridge</span>
                    <span className="font-mono text-[#6C6961]">C · D · Em7 · G</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between text-[12px] text-[#6C6961]">
                <span>Salvare locală automată · Transpunere ±12</span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    onOpenStudio()
                  }}
                  className="pointer-events-auto hidden sm:inline-flex font-bold text-[#1A1A18] underline underline-offset-4 hover:text-[#354659]"
                >
                  Deschide Studio
                </button>
              </div>
            </div>

            {/* Vertical Divider Handle */}
            <div
              className="absolute top-0 bottom-0 w-[2px] pointer-events-none z-30 bg-[#8BA5BE]"
              style={{ left: `${splitPct}%` }}
            >
              <div className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-10 h-10 rounded-full bg-[#FAF9F6] text-[#1F1F1D] border border-[#DFDDD5] shadow-xl flex items-center justify-center">
                <SlidersHorizontal className="w-4 h-4" />
              </div>
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between text-[11px] font-bold uppercase tracking-[0.12em] text-[#A5A29A]">
            <span>← Trage slider-ul</span>
            <span>Studio / Live →</span>
          </div>
        </ScrollReveal>
      </div>
    </section>
  )
}
