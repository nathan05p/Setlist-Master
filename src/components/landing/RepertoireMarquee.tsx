'use client'

import React from 'react'
import { ScrollReveal, StarburstBadge } from './LandingMotion'

interface RepertoireMarqueeProps {
  rootRef?: React.RefObject<HTMLElement | null>
  onOpenStudio: () => void
}

const COL_A = [
  { label: 'G Major', sub: 'Transpunere', bg: '#FAF9F6', ink: '#1A1A18' },
  { label: 'ChordPro', sub: 'Import PCO', bg: '#354659', ink: '#FAF9F6' },
  { label: 'Click WAV', sub: 'Export audio', bg: '#ECE9E2', ink: '#1A1A18' },
  { label: 'Mod Live', sub: 'Contrast scenă', bg: '#2A2A27', ink: '#FAF9F6' },
  { label: 'Offline', sub: 'Cache local', bg: '#EFF1F4', ink: '#354659' },
  { label: 'Setlist', sub: 'Drag & drop', bg: '#3E463D', ink: '#FAF9F6' },
]

const COL_B = [
  { label: 'MP4 Video', sub: 'Click vizual', bg: '#2A2A27', ink: '#FAF9F6' },
  { label: 'Voice Memo', sub: 'Idei rapide', bg: '#FAF9F6', ink: '#1A1A18' },
  { label: 'Smart Chords', sub: 'Audio live', bg: '#E7E0CF', ink: '#1A1A18' },
  { label: '128 BPM', sub: 'Tempo sync', bg: '#354659', ink: '#FAF9F6' },
  { label: 'PDF Board', sub: 'Printabil', bg: '#ECE9E2', ink: '#1A1A18' },
  { label: 'AI Studio', sub: 'Asistent', bg: '#3E463D', ink: '#FAF9F6' },
]

/**
 * 2-Column infinite vertical marquee styled strictly in Studio Monochrome & Warm Stone.
 */
export function RepertoireMarquee({ rootRef, onOpenStudio }: RepertoireMarqueeProps) {
  return (
    <section className="relative bg-[#1A1A18] text-[#FAF9F6] overflow-hidden">
      <div className="relative z-10 mx-auto w-full max-w-[1220px] px-6 sm:px-10 py-20 sm:py-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          {/* Left Minimalist Heading */}
          <div className="lg:col-span-6 relative">
            <ScrollReveal rootRef={rootRef}>
              <div className="relative">
                <div className="flex items-center gap-2.5 mb-5">
                  <StarburstBadge color="#8BA5BE" className="w-6 h-6" />
                  <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#8BA5BE]">
                    Ecosistem complet
                  </span>
                </div>

                <h2 className="text-[clamp(2.1rem,4.4vw,3.6rem)] font-extrabold leading-[1.03] tracking-[-0.035em]">
                  Tot ce cânți, într&#8209;un flux{' '}
                  <span className="text-[#8BA5BE]">care nu te încurcă.</span>
                </h2>

                <p className="mt-6 text-[16px] leading-[1.6] text-[#A5A29A] max-w-[44ch]">
                  De la primul refren înregistrat acasă până la click track-ul din
                  cască duminică dimineață — fiecare unealtă vorbește aceeași limbă
                  muzicală.
                </p>

                {/* Minimal Tonal Pills */}
                <div className="mt-8 flex flex-wrap gap-2.5">
                  <span
                    className="sl-sticker inline-flex items-center px-3.5 py-1.5 rounded-full bg-[#ECE9E2] text-[#1A1A18] text-[12px] font-bold"
                    style={{ ['--sl-rot' as string]: '-1.5deg' }}
                  >
                    fără tabele împrăștiate
                  </span>
                  <span
                    className="sl-sticker inline-flex items-center px-3.5 py-1.5 rounded-full bg-[#354659] text-[#FAF9F6] text-[12px] font-bold"
                    style={{ ['--sl-rot' as string]: '1.5deg', animationDelay: '-1.5s' }}
                  >
                    creat pentru muzicieni
                  </span>
                  <span
                    className="sl-sticker inline-flex items-center px-3.5 py-1.5 rounded-full bg-[#E7E0CF] text-[#1A1A18] text-[12px] font-bold"
                    style={{ ['--sl-rot' as string]: '-1deg', animationDelay: '-3s' }}
                  >
                    funcționează offline
                  </span>
                </div>

                <div className="mt-10">
                  <button
                    type="button"
                    onClick={onOpenStudio}
                    className="sl-thermal-underline-static text-[12.5px] font-bold uppercase tracking-[0.1em] text-[#FAF9F6] hover:text-[#8BA5BE] transition-colors pb-1"
                  >
                    Explorează toate uneltele →
                  </button>
                </div>
              </div>
            </ScrollReveal>
          </div>

          {/* Right 2-Column Infinite Vertical Marquee */}
          <div className="lg:col-span-6">
            <div className="sl-marquee-wrap relative h-[450px] sm:h-[500px] overflow-hidden rounded-[26px]">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute top-0 inset-x-0 h-20 z-10 bg-gradient-to-b from-[#1A1A18] to-transparent"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute bottom-0 inset-x-0 h-20 z-10 bg-gradient-to-t from-[#1A1A18] to-transparent"
              />

              <div className="grid grid-cols-2 gap-3.5 sm:gap-4 h-full">
                {/* Column A */}
                <div className="sl-marquee-up flex flex-col gap-3.5 sm:gap-4">
                  {[...COL_A, ...COL_A].map((item, i) => (
                    <div
                      key={`a-${i}`}
                      className="rounded-[20px] p-5 sm:p-6 min-h-[112px] flex flex-col justify-between border border-white/10 transition-transform duration-300 hover:scale-[1.02]"
                      style={{ backgroundColor: item.bg, color: item.ink }}
                    >
                      <span className="text-[11px] font-bold uppercase tracking-[0.1em] opacity-65">
                        {item.sub}
                      </span>
                      <span className="text-[20px] sm:text-[22px] font-extrabold leading-none tracking-[-0.025em]">
                        {item.label}
                      </span>
                    </div>
                  ))}
                </div>

                {/* Column B */}
                <div className="sl-marquee-down flex flex-col gap-3.5 sm:gap-4">
                  {[...COL_B, ...COL_B].map((item, i) => (
                    <div
                      key={`b-${i}`}
                      className="rounded-[20px] p-5 sm:p-6 min-h-[112px] flex flex-col justify-between border border-white/10 transition-transform duration-300 hover:scale-[1.02]"
                      style={{ backgroundColor: item.bg, color: item.ink }}
                    >
                      <span className="text-[11px] font-bold uppercase tracking-[0.1em] opacity-65">
                        {item.sub}
                      </span>
                      <span className="text-[20px] sm:text-[22px] font-extrabold leading-none tracking-[-0.025em]">
                        {item.label}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
