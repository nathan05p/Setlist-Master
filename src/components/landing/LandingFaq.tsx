'use client'

import React, { useState } from 'react'
import { Plus } from 'lucide-react'
import { ScrollReveal } from './LandingMotion'
import { cn } from '@/lib/utils'

const FAQ_ITEMS = [
  {
    q: 'Am nevoie de cont ca să încep?',
    a: 'Nu. Poți intra imediat ca invitat. Toate setlist-urile, tonalitățile, acordurile și modificările tale se salvează automat local în browser și rămân disponibile și fără internet.',
  },
  {
    q: 'Cum funcționează sincronizarea cu Planning Center?',
    a: 'Te conectezi din panoul Planning Center, iar SetlistMaster aduce automat planul următoarei duminici, ordinea pieselor, echipa și fișierele ChordPro direct pe tablă.',
  },
  {
    q: 'Pot transpune acordurile și asculta sunetul live?',
    a: 'Da. Fiecare piesă suportă transpunere instantanee în orice gamă (±12 semitonuri) și redare audio direct din pagină cu motorul nostru integrat de sunet.',
  },
  {
    q: 'Pot exporta click track și PDF pentru trupă?',
    a: 'Da. Generezi și exporți click track-ul în format WAV sau MP4 cu beat vizual, precum și PDF curat pentru table sau încărcare directă în Planning Center.',
  },
  {
    q: 'Funcționează și pe telefon sau tabletă pe scenă?',
    a: 'Absolut. Aplicația include un Mod Simplu optimizat pentru mobil (PWA instalabil) și un Mod Live cu contrast ridicat, tonalitate și BPM lizibile de la distanță.',
  },
]

interface LandingFaqProps {
  rootRef?: React.RefObject<HTMLElement | null>
}

export function LandingFaq({ rootRef }: LandingFaqProps) {
  const [openIdx, setOpenIdx] = useState<number | null>(0)

  return (
    <section
      id="faq"
      className="bg-[#F5F4F0] text-[#1A1A18] sl-grid-paper"
    >
      <div className="mx-auto w-full max-w-[1220px] px-6 sm:px-10 py-20 sm:py-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12">
          <div className="lg:col-span-5">
            <ScrollReveal rootRef={rootRef}>
              <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#706E67] block mb-4">
                Întrebări frecvente
              </span>
              <h2 className="text-[clamp(1.95rem,3.6vw,3rem)] font-extrabold leading-[1.05] tracking-[-0.03em] text-[#1A1A18]">
                Înainte să intri pe{' '}
                <span className="text-[#354659]">scenă.</span>
              </h2>
              <p className="mt-4 text-[15px] leading-[1.6] text-[#6C6961] max-w-[38ch]">
                Răspunsuri scurte despre salvare locală, Planning Center, acorduri și
                modul Live.
              </p>
            </ScrollReveal>
          </div>

          <div className="lg:col-span-7 border-t border-[#DFDDD5]">
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openIdx === idx
              return (
                <ScrollReveal key={item.q} rootRef={rootRef} delayMs={idx * 40}>
                  <div className="border-b border-[#DFDDD5]">
                    <button
                      type="button"
                      onClick={() => setOpenIdx(isOpen ? null : idx)}
                      aria-expanded={isOpen}
                      className="w-full py-5 sm:py-6 flex items-center justify-between gap-4 text-left group focus-visible:outline-none focus-visible:text-[#354659]"
                    >
                      <span className="text-[16px] sm:text-[17.5px] font-bold tracking-[-0.015em] group-hover:text-[#354659] transition-colors">
                        {item.q}
                      </span>
                      <span
                        className={cn(
                          'w-8 h-8 rounded-full border border-[#DFDDD5] flex items-center justify-center shrink-0 transition-all duration-300',
                          isOpen
                            ? 'bg-[#1F1F1D] text-[#FAF9F6] rotate-45 border-[#1F1F1D]'
                            : 'bg-[#FAF9F6] group-hover:border-[#1F1F1D]'
                        )}
                      >
                        <Plus className="w-4 h-4" />
                      </span>
                    </button>

                    <div
                      className={cn(
                        'grid transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]',
                        isOpen ? 'grid-rows-[1fr] opacity-100 pb-6' : 'grid-rows-[0fr] opacity-0'
                      )}
                    >
                      <div className="overflow-hidden">
                        <p className="text-[15px] leading-[1.65] text-[#6C6961] max-w-[60ch]">
                          {item.a}
                        </p>
                      </div>
                    </div>
                  </div>
                </ScrollReveal>
              )
            })}
          </div>
        </div>
      </div>
    </section>
  )
}
