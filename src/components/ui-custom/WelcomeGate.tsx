'use client'

import React, { useState, useEffect, useRef } from 'react'
import { useWorkspaceStore } from '@/store/useWorkspaceStore'
import { useLibraryStore } from '@/store/useLibraryStore'
import { ROLE_LABELS_EN, useProfileStore } from '@/store/useProfileStore'
import { MusicianAvatar } from '@/components/profile/MusicianCharacterSvg'
import { ProfileHubModal } from '@/components/profile/ProfileHubModal'
import { CreateBoardModal } from '@/components/ui-custom/CreateBoardModal'
import {
  Music,
  Music2,
  Music3,
  AudioWaveform,
  Headphones,
  Radio,
  Sparkles,
  ArrowRight,
  Calendar,
  LayoutGrid,
  UserCheck,
  Mic2,
  Sliders,
} from 'lucide-react'
import { cn } from '@/lib/utils'

interface FloatingItem {
  id: number
  left: string
  top: string
  delay: string
  duration: string
  size: string
  opacity: number
  depth: number
  kind: 'glyph' | 'chord' | 'icon'
  content: string
  iconIdx?: number
  accent?: 'coral' | 'sky' | 'amber' | 'sage'
}

interface TrailParticle {
  id: number
  x: number
  y: number
  content: string
  isChord: boolean
  color: string
  bgColor: string
  driftX: number
  rot: number
  sizeClass: string
}

const FLOATING_ITEMS: FloatingItem[] = [
  { id: 1, left: '7%', top: '14%', delay: '0s', duration: '14s', size: 'text-4xl', opacity: 0.2, depth: 18, kind: 'glyph', content: '𝄞', accent: 'sage' },
  { id: 2, left: '18%', top: '72%', delay: '-3s', duration: '16s', size: 'text-2xl', opacity: 0.22, depth: 24, kind: 'glyph', content: '♫', accent: 'coral' },
  { id: 3, left: '84%', top: '18%', delay: '-2s', duration: '13s', size: 'text-3xl', opacity: 0.2, depth: 20, kind: 'glyph', content: '♪', accent: 'sky' },
  { id: 4, left: '88%', top: '68%', delay: '-5s', duration: '17s', size: 'text-4xl', opacity: 0.18, depth: 15, kind: 'glyph', content: '♯', accent: 'sage' },
  { id: 5, left: '12%', top: '42%', delay: '-4s', duration: '15s', size: 'text-xs', opacity: 0.48, depth: 28, kind: 'chord', content: 'Cmaj7', accent: 'sky' },
  { id: 6, left: '78%', top: '42%', delay: '-7s', duration: '18s', size: 'text-xs', opacity: 0.45, depth: 22, kind: 'chord', content: 'G / B', accent: 'coral' },
  { id: 7, left: '26%', top: '16%', delay: '-6s', duration: '16s', size: 'text-xs', opacity: 0.44, depth: 14, kind: 'chord', content: 'Em7', accent: 'sage' },
  { id: 8, left: '70%', top: '82%', delay: '-1s', duration: '14s', size: 'text-xs', opacity: 0.45, depth: 26, kind: 'chord', content: 'Dsus4', accent: 'amber' },
  { id: 9, left: '34%', top: '84%', delay: '-8s', duration: '19s', size: 'text-2xl', opacity: 0.18, depth: 16, kind: 'glyph', content: '♭', accent: 'amber' },
  { id: 10, left: '64%', top: '12%', delay: '-4.5s', duration: '15s', size: 'text-2xl', opacity: 0.18, depth: 20, kind: 'glyph', content: '♫', accent: 'coral' },
  { id: 11, left: '9%', top: '86%', delay: '-2.5s', duration: '16s', size: 'w-5 h-5', opacity: 0.28, depth: 18, kind: 'icon', content: '', iconIdx: 0, accent: 'sage' },
  { id: 12, left: '92%', top: '38%', delay: '-6.5s', duration: '14s', size: 'w-5 h-5', opacity: 0.28, depth: 24, kind: 'icon', content: '', iconIdx: 1, accent: 'sky' },
  { id: 13, left: '46%', top: '9%', delay: '-3.2s', duration: '17s', size: 'w-5 h-5', opacity: 0.26, depth: 12, kind: 'icon', content: '', iconIdx: 2, accent: 'coral' },
  { id: 14, left: '53%', top: '89%', delay: '-9s', duration: '15s', size: 'w-5 h-5', opacity: 0.26, depth: 20, kind: 'icon', content: '', iconIdx: 3, accent: 'amber' },
  { id: 15, left: '22%', top: '56%', delay: '-5.5s', duration: '18s', size: 'w-4 h-4', opacity: 0.25, depth: 16, kind: 'icon', content: '', iconIdx: 4, accent: 'coral' },
  { id: 16, left: '76%', top: '60%', delay: '-1.5s', duration: '13s', size: 'w-4 h-4', opacity: 0.25, depth: 22, kind: 'icon', content: '', iconIdx: 5, accent: 'sage' },
]

const AMBIENT_ICONS = [Music2, AudioWaveform, Headphones, Radio, Mic2, Sliders]

const TRAIL_GLYPHS = ['♪', '♫', '♬', '𝄞', '♯', '♭', '♩']
const TRAIL_CHORDS = ['Cmaj7', 'G/B', 'Em7', 'Dsus4', 'Am9', 'Fmaj7', 'Bm7']

// Warm Studio Fusion dynamic harmonic palette linked to screen quadrants
const HARMONIC_PALETTE = [
  { color: '#E85A3C', bg: 'rgba(245, 93, 62, 0.14)', glow: 'rgba(245, 93, 62, 0.22)' },   // Coral
  { color: '#C69600', bg: 'rgba(247, 203, 21, 0.2)', glow: 'rgba(247, 203, 21, 0.24)' },  // Amber
  { color: '#23748A', bg: 'rgba(118, 190, 208, 0.22)', glow: 'rgba(118, 190, 208, 0.28)' }, // Sky
  { color: '#566246', bg: 'rgba(164, 194, 165, 0.24)', glow: 'rgba(164, 194, 165, 0.28)' }, // Sage
]

const ACCENT_PILL: Record<string, string> = {
  coral: 'bg-[#FFF3F0]/80 border-[#F55D3E]/25 text-[#D94D2F]',
  sky: 'bg-[#EEF8FB]/80 border-[#76BED0]/45 text-[#23748A]',
  amber: 'bg-[#FEF9E3]/85 border-[#F7CB15]/45 text-[#9B7A07]',
  sage: 'bg-[#EEF4EE]/80 border-[#A4C2A5]/45 text-[#566246]',
}

export function WelcomeGate() {
  const { hasEnteredStudio, enterStudio, setCurrentSetlistId, setCurrentBoardId } = useWorkspaceStore()
  const { folders, addBoard } = useLibraryStore()
  const { name: profileName, role: profileRole, hasCompletedSetup } = useProfileStore()
  const [isLeaving, setIsLeaving] = useState(false)
  const [mounted, setMounted] = useState(false)
  const [isCreatorOpen, setIsCreatorOpen] = useState(false)
  const [isCreateBoardOpen, setIsCreateBoardOpen] = useState(false)
  const [mouseOffset, setMouseOffset] = useState({ x: 0, y: 0 })
  const [cursorPx, setCursorPx] = useState<{ x: number; y: number } | null>(null)
  const [activeHarmonyIdx, setActiveHarmonyIdx] = useState(0)
  const [trail, setTrail] = useState<TrailParticle[]>([])

  const lastSpawnPosRef = useRef<{ x: number; y: number }>({ x: -999, y: -999 })
  const particleIdRef = useRef(0)
  const stepCounterRef = useRef(0)

  useEffect(() => {
    setMounted(true)
  }, [])

  if (hasEnteredStudio && !isLeaving) return null

  const allSetlists = folders.flatMap((f) => f.setlists || []).slice(0, 3)

  const handleEnter = (action?: () => void) => {
    if (isLeaving) return
    if (action) action()
    setIsLeaving(true)
    setTimeout(() => {
      enterStudio()
      setIsLeaving(false)
    }, 520)
  }

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const w = window.innerWidth || 1
    const h = window.innerHeight || 1
    const nx = (e.clientX / w - 0.5) * 2
    const ny = (e.clientY / h - 0.5) * 2
    setMouseOffset({ x: nx, y: ny })
    setCursorPx({ x: e.clientX, y: e.clientY })

    // Map cursor quadrant to a harmonious studio accent color
    const quad = (e.clientX > w / 2 ? 1 : 0) + (e.clientY > h / 2 ? 2 : 0)
    setActiveHarmonyIdx(quad)

    // Spawn musical trail particle when cursor moves >= 36px
    const dx = e.clientX - lastSpawnPosRef.current.x
    const dy = e.clientY - lastSpawnPosRef.current.y
    const dist = Math.hypot(dx, dy)

    if (dist >= 36) {
      lastSpawnPosRef.current = { x: e.clientX, y: e.clientY }
      stepCounterRef.current += 1

      const isChord = stepCounterRef.current % 5 === 0
      const content = isChord
        ? TRAIL_CHORDS[stepCounterRef.current % TRAIL_CHORDS.length]
        : TRAIL_GLYPHS[stepCounterRef.current % TRAIL_GLYPHS.length]

      const themePick = HARMONIC_PALETTE[(quad + (stepCounterRef.current % 2)) % HARMONIC_PALETTE.length]
      const id = ++particleIdRef.current

      const particle: TrailParticle = {
        id,
        x: e.clientX + (Math.random() * 14 - 7),
        y: e.clientY + (Math.random() * 14 - 7),
        content,
        isChord,
        color: themePick.color,
        bgColor: themePick.bg,
        driftX: Math.round(Math.random() * 54 - 27),
        rot: Math.round(Math.random() * 24 - 12),
        sizeClass: isChord ? 'text-[11px]' : stepCounterRef.current % 2 === 0 ? 'text-2xl' : 'text-xl',
      }

      setTrail((prev) => [...prev.slice(-24), particle])

      // Auto-prune after animation finishes
      setTimeout(() => {
        setTrail((prev) => prev.filter((p) => p.id !== id))
      }, 1200)
    }
  }

  const activeGlow = HARMONIC_PALETTE[activeHarmonyIdx]

  return (
    <div
      onMouseMove={handleMouseMove}
      className={cn(
        'fixed inset-0 z-[100] flex items-center justify-center overflow-hidden transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]',
        isLeaving
          ? 'opacity-0 scale-105 blur-md pointer-events-none'
          : mounted
          ? 'opacity-100 scale-100 blur-0'
          : 'opacity-0 scale-95'
      )}
      style={{
        background:
          'radial-gradient(ellipse 85% 75% at 50% 0%, #FAF9F6 0%, #F1F2EB 50%, #ECECE4 100%)',
      }}
    >
      {/* Dynamic Harmonic Aura Following Cursor */}
      {cursorPx && (
        <div
          className="pointer-events-none fixed z-[2] w-[420px] h-[420px] rounded-full blur-[95px] transition-colors duration-700 ease-out"
          style={{
            left: `${cursorPx.x}px`,
            top: `${cursorPx.y}px`,
            transform: 'translate(-50%, -50%)',
            background: `radial-gradient(circle, ${activeGlow.glow} 0%, transparent 70%)`,
          }}
        />
      )}

      {/* Subtle Ambient Soundwave Rings */}
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden">
        <div className="w-[540px] h-[540px] rounded-full border border-[#566246]/[0.09] animate-pulse-ring" />
        <div
          className="absolute w-[780px] h-[780px] rounded-full border border-[#76BED0]/[0.14] animate-pulse-ring"
          style={{ animationDelay: '-2.5s' }}
        />
        <div
          className="absolute w-[1040px] h-[1040px] rounded-full border border-[#F55D3E]/[0.09] animate-pulse-ring"
          style={{ animationDelay: '-4.5s' }}
        />
      </div>

      {/* Warm Organic Ambient Orbs */}
      <div
        className="pointer-events-none absolute -top-28 -left-24 w-[480px] h-[480px] rounded-full bg-[#A4C2A5]/30 blur-[110px] transition-transform duration-700 ease-out"
        style={{
          transform: `translate3d(${mouseOffset.x * -22}px, ${mouseOffset.y * -22}px, 0)`,
        }}
      />
      <div
        className="pointer-events-none absolute -bottom-32 -right-24 w-[500px] h-[500px] rounded-full bg-[#76BED0]/28 blur-[120px] transition-transform duration-700 ease-out"
        style={{
          transform: `translate3d(${mouseOffset.x * 24}px, ${mouseOffset.y * 24}px, 0)`,
        }}
      />
      <div
        className="pointer-events-none absolute top-1/2 left-1/4 w-[320px] h-[320px] rounded-full bg-[#F7CB15]/20 blur-[105px] transition-transform duration-700 ease-out"
        style={{
          transform: `translate3d(${mouseOffset.x * -14}px, ${mouseOffset.y * 16}px, 0)`,
        }}
      />
      <div
        className="pointer-events-none absolute top-1/4 right-1/5 w-[300px] h-[300px] rounded-full bg-[#F55D3E]/15 blur-[105px] transition-transform duration-700 ease-out"
        style={{
          transform: `translate3d(${mouseOffset.x * 16}px, ${mouseOffset.y * -14}px, 0)`,
        }}
      />

      {/* Interactive Cursor Musical Particle Trail */}
      <div className="pointer-events-none fixed inset-0 z-[5] overflow-hidden select-none">
        {trail.map((p) => (
          <div
            key={p.id}
            className="absolute animate-music-trail"
            style={
              {
                left: `${p.x}px`,
                top: `${p.y}px`,
                '--drift-x': `${p.driftX}px`,
                '--rot': `${p.rot}deg`,
              } as React.CSSProperties
            }
          >
            {p.isChord ? (
              <span
                className="px-2.5 py-0.5 rounded-full font-mono font-extrabold text-[11px] shadow-xs backdrop-blur-sm border"
                style={{
                  color: p.color,
                  backgroundColor: p.bgColor,
                  borderColor: `${p.color}40`,
                }}
              >
                {p.content}
              </span>
            ) : (
              <span
                className={cn('font-serif font-bold drop-shadow-xs', p.sizeClass)}
                style={{ color: p.color }}
              >
                {p.content}
              </span>
            )}
          </div>
        ))}
      </div>

      {/* Subtle Floating Musical Elements in Background */}
      <div className="pointer-events-none absolute inset-0 z-[3] overflow-hidden select-none">
        {FLOATING_ITEMS.map((item) => {
          const IconComp =
            item.iconIdx !== undefined ? AMBIENT_ICONS[item.iconIdx % AMBIENT_ICONS.length] : null
          const pillStyle = ACCENT_PILL[item.accent || 'sage']
          return (
            <div
              key={item.id}
              className="absolute transition-transform duration-700 ease-out"
              style={{
                left: item.left,
                top: item.top,
                transform: `translate3d(${mouseOffset.x * item.depth}px, ${mouseOffset.y * item.depth}px, 0)`,
              }}
            >
              <div
                className={item.id % 2 === 0 ? 'animate-float-slow' : 'animate-float-drift'}
                style={{
                  animationDelay: item.delay,
                  animationDuration: item.duration,
                  opacity: item.opacity,
                }}
              >
                {item.kind === 'glyph' && (
                  <span className={cn('font-serif text-[#566246] select-none', item.size)}>
                    {item.content}
                  </span>
                )}
                {item.kind === 'chord' && (
                  <span
                    className={cn(
                      'px-3 py-1 rounded-full border font-mono font-bold text-xs shadow-xs backdrop-blur-sm',
                      pillStyle
                    )}
                  >
                    {item.content}
                  </span>
                )}
                {item.kind === 'icon' && IconComp && (
                  <div className={cn('p-2.5 rounded-2xl border shadow-xs backdrop-blur-sm', pillStyle)}>
                    <IconComp className={item.size} />
                  </div>
                )}
              </div>
            </div>
          )
        })}
      </div>

      {/* Main Centered Guest Entry Card */}
      <div className="relative z-10 w-full max-w-[460px] mx-4">
        <div className="apple-glass rounded-[32px] p-8 sm:p-10 shadow-apple-card border border-[#D8DAD3]/90">
          <div className="flex flex-col items-center text-center">
            {hasCompletedSetup ? (
              <div className="relative mb-5">
                <button
                  type="button"
                  onClick={() => setIsCreatorOpen(true)}
                  className="group relative rounded-full transition-transform hover:scale-105 active:scale-95"
                  title="Edit your profile"
                >
                  <MusicianAvatar
                    size="xl"
                    className="w-20 h-20 ring-4 ring-white shadow-xl group-hover:ring-[#E85A3C]"
                  />
                  <span className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-[#2F312E] text-white border-2 border-[#FAF9F6] flex items-center justify-center shadow-md group-hover:bg-[#E85A3C] transition-colors">
                    <Sliders className="w-3.5 h-3.5" />
                  </span>
                </button>
              </div>
            ) : (
              <div className="relative mb-6">
                <div className="w-16 h-16 rounded-[22px] bg-gradient-to-br from-[#F55D3E] to-[#E24B2C] flex items-center justify-center shadow-glow-accent ring-4 ring-[#F55D3E]/15">
                  <Music className="w-8 h-8 text-white" strokeWidth={2.2} />
                </div>
                <div className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-[#F7CB15] border-2 border-[#FAF9F6] flex items-center justify-center shadow-sm">
                  <Sparkles className="w-3 h-3 text-[#2F312E]" />
                </div>
              </div>
            )}

            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#566246]/10 text-[#566246] border border-[#A4C2A5]/50 text-[11px] font-bold tracking-wide uppercase mb-3">
              <Music3 className="w-3 h-3" />
              {hasCompletedSetup ? ROLE_LABELS_EN[profileRole] || profileRole : 'Warm Studio Workspace'}
            </div>

            <h1 className="text-3xl font-extrabold tracking-tight text-[#2F312E]">
              {hasCompletedSetup ? `Bine ai revenit, ${profileName}!` : 'SetlistMaster'}
            </h1>
            <p className="mt-2.5 text-sm text-[#6E746F] leading-relaxed max-w-[330px]">
              Organizează programele, ascultă acorduri, înregistrează idei audio, generează click-uri și intră în modul Live cu un singur click.
            </p>
          </div>

          {/* Primary Entry & Quick Profile Setup */}
          <div className="mt-7 space-y-2.5">
            <button
              type="button"
              onClick={() => handleEnter()}
              className="group w-full py-3.5 px-6 rounded-2xl bg-gradient-to-r from-[#F55D3E] to-[#E04D2F] hover:from-[#F76B4E] hover:to-[#E85A3C] text-white font-bold text-[15px] shadow-glow-accent hover:shadow-lg hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.99] transition-all duration-200 flex items-center justify-center gap-2.5"
            >
              <UserCheck className="w-5 h-5 opacity-95" />
              <span>Intră în Studio</span>
              <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
            </button>

            {!hasCompletedSetup && (
              <button
                type="button"
                onClick={() => setIsCreatorOpen(true)}
                className="w-full py-2.5 px-5 rounded-2xl bg-[#ECECE4] hover:bg-[#E2E3DA] border border-[#D8DAD3] text-[#2F312E] font-bold text-xs transition-all active:scale-[0.99] flex items-center justify-center gap-2"
              >
                <Sliders className="w-3.5 h-3.5 text-[#566246]" />
                <span>Configurează Profilul (Nume, Rol &amp; Poză)</span>
              </button>
            )}

            {/* Quick Jump Options */}
            <div className="pt-3">
              <div className="flex items-center gap-2 mb-2.5">
                <div className="h-px flex-1 bg-[#D8DAD3]" />
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#878E88]">
                  Sau deschide direct
                </span>
                <div className="h-px flex-1 bg-[#D8DAD3]" />
              </div>

              <div className="grid grid-cols-2 gap-2">
                {allSetlists.slice(0, 2).map((sl) => (
                  <button
                    key={sl.id}
                    onClick={() => handleEnter(() => setCurrentSetlistId(sl.id))}
                    className="group flex items-center gap-2.5 p-2.5 rounded-2xl bg-white/85 hover:bg-white border border-[#D8DAD3] hover:border-[#76BED0] text-left transition-all duration-200 hover:shadow-sm active:scale-[0.98]"
                  >
                    <div className="w-8 h-8 rounded-xl bg-[#E6F3F7] text-[#2E8FA8] flex items-center justify-center flex-shrink-0 group-hover:bg-[#2E8FA8] group-hover:text-white transition-colors">
                      <Calendar className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#2F312E] truncate">{sl.name}</p>
                      <p className="text-[10px] text-[#878E88] font-medium">
                        {(sl.songIds || []).length} piese
                      </p>
                    </div>
                  </button>
                ))}
              </div>

              <button
                onClick={() => setIsCreateBoardOpen(true)}
                className="mt-2 w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-2xl bg-[#ECECE4] hover:bg-[#E2E3DA] text-[#2F312E] font-semibold text-xs transition-all active:scale-[0.99]"
              >
                <LayoutGrid className="w-3.5 h-3.5 text-[#566246]" />
                Creează o tablă nouă (simplă sau cu Setlist PCO)
              </button>
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-[#D8DAD3]/80 flex items-center justify-between text-[11px] text-[#878E88] font-medium">
            <span className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#566246] animate-pulse" />
              {hasCompletedSetup ? 'Profil activ • Salvare locală' : 'Mod Guest • Salvare locală'}
            </span>
            <span>Mișcă cursorul pentru armonii ♪</span>
          </div>
        </div>
      </div>

      {/* Profile Setup Modal */}
      <ProfileHubModal
        open={isCreatorOpen}
        onOpenChange={setIsCreatorOpen}
        onSaved={() => {
          if (!hasCompletedSetup) {
            handleEnter()
          }
        }}
      />

      {/* New Board Modal with optional Planning Center Setlist Auto-Import */}
      <CreateBoardModal
        open={isCreateBoardOpen}
        onOpenChange={setIsCreateBoardOpen}
        onCreated={() => handleEnter()}
      />
    </div>
  )
}
