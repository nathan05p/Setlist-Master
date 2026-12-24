'use client'

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useWorkspaceStore } from '@/store/useWorkspaceStore'
import { useLibraryStore } from '@/store/useLibraryStore'
import { useBoardSetlistStore } from '@/store/useBoardSetlistStore'
import { ROLE_LABELS_EN, useProfileStore } from '@/store/useProfileStore'
import { usePcoStore } from '@/store/usePcoStore'
import { checkPcoStatus, fetchPcoPlans, fetchPlanDetails } from '@/lib/pcoApi'
import {
  LandingSetlistOption,
  LandingSetlistSong,
  buildLandingSetlistOptions,
} from '@/lib/landingSetlist'
import { MusicianAvatar } from '@/components/profile/MusicianCharacterSvg'
import { ProfileHubModal } from '@/components/profile/ProfileHubModal'
import { CreateBoardModal } from '@/components/ui-custom/CreateBoardModal'
import { PlanningCenterDashboard } from '@/components/ui-custom/PlanningCenterDashboard'
import { BrandMark, ScrollReveal } from '@/components/landing/LandingMotion'
import { LandingIntro } from '@/components/landing/LandingIntro'
import { HeroSetlistCard } from '@/components/landing/HeroSetlistCard'
import { WorkflowShowcase } from '@/components/landing/WorkflowShowcase'
import { ArrowRight, CalendarCheck2, FileDown, HardDriveDownload, Sliders } from 'lucide-react'
import { cn } from '@/lib/utils'

export function WelcomeGate() {
  const {
    hasEnteredStudio,
    enterStudio,
    setCurrentSetlistId,
    setCurrentSongId,
    setCurrentBoardId,
    setMode,
  } = useWorkspaceStore()

  const { folders, songs, boards } = useLibraryStore()
  const { byBoard } = useBoardSetlistStore()
  const { name: profileName, role: profileRole, hasCompletedSetup } = useProfileStore()
  const {
    appId,
    appSecret,
    serverConnected,
    orgName,
    plans,
    currentPlanId,
    currentPlanItems,
    setServerStatus,
    setPlansData,
    setCurrentPlan,
    setCurrentPlanData,
  } = usePcoStore()

  const scrollRef = useRef<HTMLDivElement | null>(null)
  const [mounted, setMounted] = useState(false)
  const [introLifting, setIntroLifting] = useState(false)
  const [isLeaving, setIsLeaving] = useState(false)
  const [scrollProgress, setScrollProgress] = useState(0)
  const [scrolled, setScrolled] = useState(false)
  const [selectedSetlistIdx, setSelectedSetlistIdx] = useState(0)
  const [isSyncingPco, setIsSyncingPco] = useState(false)

  const [isProfileOpen, setIsProfileOpen] = useState(false)
  const [isCreateBoardOpen, setIsCreateBoardOpen] = useState(false)
  const [isPcoOpen, setIsPcoOpen] = useState(false)

  const isPcoConnected = serverConnected || !!(appId && appSecret)
  const isCachedAccount = hasCompletedSetup || isPcoConnected

  const syncUpcomingPcoPlan = useCallback(
    async (force = false) => {
      try {
        setIsSyncingPco(true)
        const status = await checkPcoStatus()
        if (!status.configured) {
          setServerStatus(false, null)
          return
        }
        setServerStatus(true, status.orgName || null)

        const shouldFetchPlans = force || plans.length === 0 || currentPlanItems.length === 0
        if (!shouldFetchPlans) return

        const data = await fetchPcoPlans()
        setPlansData(data.serviceTypes, data.plans)

        const upcoming = data.plans.find((p) => !p.isPast) || data.plans[0]
        if (upcoming) {
          setCurrentPlan(upcoming.id)
          const details = await fetchPlanDetails(upcoming.serviceTypeId, upcoming.id)
          setCurrentPlanData(details.items, details.teams, details.planNotes)
        }
      } catch {
        // Silent background sync — cached state remains intact
      } finally {
        setIsSyncingPco(false)
      }
    },
    [
      plans.length,
      currentPlanItems.length,
      setServerStatus,
      setPlansData,
      setCurrentPlan,
      setCurrentPlanData,
    ]
  )

  useEffect(() => {
    setMounted(true)
  }, [])

  // Quietly verify & hydrate upcoming PCO setlist when connected or on initial mount
  useEffect(() => {
    if (!mounted || hasEnteredStudio) return
    syncUpcomingPcoPlan(false)
    // Run only once on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mounted, hasEnteredStudio])

  const setlistOptions = useMemo(() => {
    if (!mounted) return []
    return buildLandingSetlistOptions({
      folders,
      songs,
      byBoard,
      boards,
      pcoPlans: plans,
      pcoCurrentPlanId: currentPlanId,
      pcoCurrentPlanItems: currentPlanItems,
      pcoOrgName: orgName,
      hasCompletedSetup,
      isPcoConnected,
    })
  }, [
    mounted,
    folders,
    songs,
    byBoard,
    boards,
    plans,
    currentPlanId,
    currentPlanItems,
    orgName,
    hasCompletedSetup,
    isPcoConnected,
  ])

  useEffect(() => {
    if (selectedSetlistIdx >= setlistOptions.length && setlistOptions.length > 0) {
      setSelectedSetlistIdx(0)
    }
  }, [selectedSetlistIdx, setlistOptions.length])

  const handleScroll = () => {
    const el = scrollRef.current
    if (!el) return
    const max = Math.max(1, el.scrollHeight - el.clientHeight)
    const ratio = Math.min(1, Math.max(0, el.scrollTop / max))
    setScrollProgress(ratio)
    setScrolled(el.scrollTop > 16)
  }

  const scrollToSection = (id: string) => {
    const container = scrollRef.current
    const target = container?.querySelector(`#${id}`) as HTMLElement | null
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }

  if (hasEnteredStudio && !isLeaving) return null

  const handleEnter = (action?: () => void) => {
    if (isLeaving) return
    if (action) action()
    setIsLeaving(true)
    setTimeout(() => {
      enterStudio()
      setIsLeaving(false)
    }, 380)
  }

  const handleOpenOption = (option: LandingSetlistOption) => {
    if (option.source === 'pco') {
      setIsPcoOpen(true)
      return
    }
    handleEnter(() => {
      setMode('EDIT')
      if (option.boardId) {
        setCurrentBoardId(option.boardId)
      } else if (option.setlistId) {
        setCurrentSetlistId(option.setlistId)
      }
    })
  }

  const handleOpenSong = (song: LandingSetlistSong, option: LandingSetlistOption) => {
    if (option.source === 'pco') {
      setIsPcoOpen(true)
      return
    }
    handleEnter(() => {
      setMode('EDIT')
      if (song.boardId) {
        setCurrentBoardId(song.boardId)
      } else if (song.setlistId || option.setlistId) {
        setCurrentSetlistId(song.setlistId || option.setlistId || null)
      }
      if (song.librarySongId) {
        setCurrentSongId(song.librarySongId)
      }
    })
  }

  const handleOpenLive = (option: LandingSetlistOption) => {
    if (option.source === 'pco') {
      setIsPcoOpen(true)
      return
    }
    handleEnter(() => {
      if (option.boardId) {
        setCurrentBoardId(option.boardId)
      } else if (option.setlistId) {
        setCurrentSetlistId(option.setlistId)
      }
      setMode('LIVE')
    })
  }

  const firstName = (profileName || '').trim().split(/\s+/)[0] || ''
  const activeRoleLabel = ROLE_LABELS_EN[profileRole] || profileRole
  const primaryOption = setlistOptions[selectedSetlistIdx] || setlistOptions[0]

  return (
    <div
      ref={scrollRef}
      onScroll={handleScroll}
      className={cn(
        'sl-landing fixed inset-0 z-[45] overflow-y-auto overflow-x-hidden transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]',
        isLeaving
          ? 'opacity-0 scale-[1.02] pointer-events-none'
          : 'opacity-100 scale-100'
      )}
    >
      {/* Opening Downbeat Entrance Curtain */}
      <LandingIntro onLiftStart={() => setIntroLifting(true)} />

      {/* Subtle architectural top scroll progress line */}
      <div
        aria-hidden="true"
        className="fixed top-0 left-0 right-0 h-[2px] z-[120] pointer-events-none bg-transparent"
      >
        <div
          className="h-full bg-[#3A5A5E] origin-left transition-transform duration-100 ease-out"
          style={{ transform: `scaleX(${scrollProgress})` }}
        />
      </div>

      {/* Sticky Minimal Header */}
      <header
        className={cn(
          'sticky top-0 z-[110] w-full transition-all duration-300',
          introLifting ? 'sl-nav-drop' : 'opacity-0',
          scrolled
            ? 'bg-[#E6EBEF]/90 backdrop-blur-md border-b border-[#C9D3DC]'
            : 'bg-transparent border-b border-transparent'
        )}
        style={{ animationDelay: '180ms' }}
      >
        <div className="mx-auto w-full max-w-[1160px] px-6 sm:px-10 h-[72px] flex items-center justify-between gap-4">
          {/* Brand */}
          <button
            type="button"
            onClick={() => scrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' })}
            className="flex items-center gap-2.5 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3A5A5E] rounded-lg"
          >
            <BrandMark className="transition-transform duration-300 group-hover:scale-105" />
            <span className="text-[16px] font-extrabold tracking-[-0.025em] text-[#2E3440]">
              SetlistMaster
            </span>
          </button>

          {/* Quiet Navigation */}
          <nav className="hidden md:flex items-center gap-7 text-[13px] font-semibold text-[#505B69]">
            <button
              type="button"
              onClick={() => scrollToSection('flux')}
              className="hover:text-[#2E3440] transition-colors focus-visible:outline-none focus-visible:text-[#2E3440]"
            >
              Flux de lucru
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('sync')}
              className="hover:text-[#2E3440] transition-colors focus-visible:outline-none focus-visible:text-[#2E3440]"
            >
              Sincronizare
            </button>
            <button
              type="button"
              onClick={() => setIsPcoOpen(true)}
              className="inline-flex items-center gap-1.5 hover:text-[#2E3440] transition-colors focus-visible:outline-none focus-visible:text-[#2E3440]"
            >
              <span>Planning Center</span>
              {isPcoConnected && <span className="w-1.5 h-1.5 rounded-full bg-[#3A5A5E]" />}
            </button>
          </nav>

          {/* Account Pill + Primary Enter Action */}
          <div className="flex items-center gap-2.5">
            {hasCompletedSetup ? (
              <button
                type="button"
                onClick={() => setIsProfileOpen(true)}
                title={`${profileName} (${activeRoleLabel}) — Editează profilul`}
                className="hidden sm:inline-flex items-center gap-2 pl-1.5 pr-3 py-1 rounded-full bg-[#F2F5F7] border border-[#C9D3DC] hover:border-[#3A5A5E] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3A5A5E]"
              >
                <MusicianAvatar size="sm" className="w-6 h-6" />
                <span className="text-[12px] font-semibold text-[#2E3440] max-w-[120px] truncate">
                  {firstName || profileName}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setIsProfileOpen(true)}
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-[13px] font-semibold text-[#505B69] hover:text-[#2E3440] hover:bg-[#DCE3E8]/70 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3A5A5E]"
              >
                <Sliders className="w-3.5 h-3.5" />
                <span>Profil</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => handleEnter()}
              className="inline-flex items-center gap-1.5 h-10 px-4 rounded-xl bg-[#F2F5F7] hover:bg-white border border-[#C9D3DC] hover:border-[#2E3440]/40 text-[#2E3440] text-[13px] font-bold transition-all active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3A5A5E]"
            >
              <span>Intră în Studio</span>
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative sl-grid-bg border-b border-[#C9D3DC]/70">
        {/* Soft atmospheric radial depth */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 68% 58% at 78% 42%, rgba(143, 179, 200, 0.24) 0%, rgba(230, 235, 239, 0) 70%), radial-gradient(ellipse 55% 45% at 15% 12%, rgba(242, 245, 247, 0.85) 0%, rgba(230, 235, 239, 0) 68%)',
          }}
        />

        <div className="relative z-10 mx-auto w-full max-w-[1160px] px-6 sm:px-10 pt-10 sm:pt-14 pb-12 sm:pb-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-10 items-center">
            {/* Left Editorial Column */}
            <div className="lg:col-span-6">
              <h1 className="text-[clamp(2rem,3.85vw,3.4rem)] font-extrabold leading-[1.06] tracking-[-0.03em] text-[#2E3440]">
                <span className="overflow-hidden block pb-[0.04em]">
                  <span
                    className={cn(introLifting ? 'sl-hero-mask-line' : 'block opacity-0')}
                    style={{ animationDelay: '160ms' }}
                  >
                    {isCachedAccount && firstName ? 'Duminica ta,' : 'Duminica,'}
                  </span>
                </span>
                <span className="overflow-hidden block pb-[0.04em]">
                  <span
                    className={cn(introLifting ? 'sl-hero-mask-line' : 'block opacity-0')}
                    style={{ animationDelay: '250ms' }}
                  >
                    {isCachedAccount && firstName ? 'gata de cântat.' : 'pregătită'}
                  </span>
                </span>
                {!isCachedAccount && (
                  <span className="overflow-hidden block pb-[0.06em]">
                    <span
                      className={cn(introLifting ? 'sl-hero-mask-line' : 'block opacity-0')}
                      style={{ animationDelay: '340ms' }}
                    >
                      dintr&#8209;un singur loc.
                    </span>
                  </span>
                )}
              </h1>

              <p
                className={cn(
                  'mt-6 text-[17px] sm:text-[18px] leading-[1.58] text-[#505B69] max-w-[44ch]',
                  introLifting ? 'sl-hero-fade' : 'opacity-0'
                )}
                style={{ animationDelay: '410ms' }}
              >
                {isCachedAccount && firstName
                  ? `Salut, ${firstName}. Programul tău este păstrat local și pregătit pentru repetiție, acorduri și modul Live.`
                  : 'Programe, acorduri, idei audio și click pentru echipa de închinare — fără tabele împrăștiate.'}
              </p>

              {/* Action Row */}
              <div
                className={cn(
                  'mt-8 flex flex-wrap items-center gap-3',
                  introLifting ? 'sl-hero-fade' : 'opacity-0'
                )}
                style={{ animationDelay: '480ms' }}
              >
                {isCachedAccount && primaryOption && primaryOption.source !== 'preview' ? (
                  <button
                    type="button"
                    onClick={() => handleOpenOption(primaryOption)}
                    className="sl-btn-sheen group inline-flex items-center gap-2.5 h-12 px-6 rounded-xl bg-[#3A5A5E] hover:bg-[#2F4B4E] text-[#E6EBEF] text-[15px] font-bold shadow-[0_12px_28px_-8px_rgba(46,52,64,0.38)] transition-all hover:-translate-y-0.5 active:translate-y-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2E3440] focus-visible:ring-offset-2 focus-visible:ring-offset-[#E6EBEF]"
                  >
                    <span>Deschide programul următor</span>
                    <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setIsCreateBoardOpen(true)}
                    className="sl-btn-sheen group inline-flex items-center gap-2.5 h-12 px-6 rounded-xl bg-[#3A5A5E] hover:bg-[#2F4B4E] text-[#E6EBEF] text-[15px] font-bold shadow-[0_12px_28px_-8px_rgba(46,52,64,0.38)] transition-all hover:-translate-y-0.5 active:translate-y-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2E3440] focus-visible:ring-offset-2 focus-visible:ring-offset-[#E6EBEF]"
                  >
                    <span>Creează primul program</span>
                    <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
                  </button>
                )}

                <button
                  type="button"
                  onClick={() =>
                    isCachedAccount ? setIsCreateBoardOpen(true) : handleEnter()
                  }
                  className="inline-flex items-center gap-2 h-12 px-5 rounded-xl bg-transparent hover:bg-[#DCE3E8]/75 border border-[#C9D3DC] text-[#2E3440] text-[14px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3A5A5E]"
                >
                  <span>{isCachedAccount ? 'Tablă nouă' : 'Explorează Studio'}</span>
                </button>
              </div>

              {/* Quiet contextual status note */}
              <div
                className={cn(
                  'mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 text-[13px] text-[#505B69]',
                  introLifting ? 'sl-hero-fade' : 'opacity-0'
                )}
                style={{ animationDelay: '550ms' }}
              >
                {isCachedAccount ? (
                  <span className="inline-flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-[#3A5A5E]" />
                    <span>
                      Cont salvat local
                      {isPcoConnected
                        ? ` · Planning Center conectat${orgName ? ` (${orgName})` : ''}`
                        : ` · ${activeRoleLabel}`}
                    </span>
                  </span>
                ) : (
                  <span>Poți începe ca invitat. Datele se salvează automat local.</span>
                )}
              </div>
            </div>

            {/* Right Interactive Upcoming Setlist Card */}
            <div className="lg:col-span-6">
              {mounted && setlistOptions.length > 0 && (
                <HeroSetlistCard
                  options={setlistOptions}
                  selectedIdx={selectedSetlistIdx}
                  onSelectIdx={setSelectedSetlistIdx}
                  onOpenSetlist={handleOpenOption}
                  onOpenSong={handleOpenSong}
                  onOpenLive={handleOpenLive}
                  isSyncingPco={isSyncingPco}
                  onRefreshPco={
                    isPcoConnected ? () => syncUpcomingPcoPlan(true) : undefined
                  }
                  isCachedAccount={isCachedAccount}
                  animateIn={introLifting}
                />
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Interactive 3-Step Workflow Showcase (Pregătești / Prinzi ideile / Cânți) */}
      <WorkflowShowcase rootRef={scrollRef} />

      {/* Architectural Dark Band — Sync, Offline Cache & Export */}
      <section id="sync" className="bg-[#2E3440] text-[#E6EBEF] border-y border-[#3A5A5E]/35">
        <div className="mx-auto w-full max-w-[1160px] px-6 sm:px-10 py-16 sm:py-20">
          <ScrollReveal rootRef={scrollRef}>
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
              <h2 className="text-[clamp(1.75rem,3.4vw,2.6rem)] font-extrabold tracking-[-0.03em] leading-[1.1] max-w-[20ch] text-balance">
                Construit pentru repetiție și scenă.
              </h2>
              <p className="text-[15px] leading-[1.6] text-[#B8C7D1] max-w-[42ch]">
                Tot ce ai nevoie înainte de program rămâne rapid, coerent și disponibil inclusiv fără conexiune.
              </p>
            </div>
          </ScrollReveal>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8">
            <ScrollReveal rootRef={scrollRef} delayMs={0}>
              <div className="h-full border-t border-[#8FB3C8]/30 pt-6 flex flex-col">
                <CalendarCheck2 className="w-5 h-5 text-[#8FB3C8] mb-4" strokeWidth={1.8} />
                <h3 className="text-[18px] font-bold tracking-[-0.015em] text-[#E6EBEF]">
                  Planning Center
                </h3>
                <p className="mt-2 text-[14px] leading-[1.6] text-[#B8C7D1] flex-1">
                  Importă planurile următoare, echipa și fișierele ChordPro direct în programul de duminică.
                </p>
                <button
                  type="button"
                  onClick={() => setIsPcoOpen(true)}
                  className="mt-5 inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#8FB3C8] hover:text-[#E6EBEF] transition-colors self-start focus-visible:outline-none focus-visible:underline"
                >
                  <span>{isPcoConnected ? 'Deschide planurile PCO' : 'Conectează Planning Center'}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </ScrollReveal>

            <ScrollReveal rootRef={scrollRef} delayMs={80}>
              <div className="h-full border-t border-[#8FB3C8]/30 pt-6 flex flex-col">
                <HardDriveDownload className="w-5 h-5 text-[#8FB3C8] mb-4" strokeWidth={1.8} />
                <h3 className="text-[18px] font-bold tracking-[-0.015em] text-[#E6EBEF]">
                  Cache inteligent local
                </h3>
                <p className="mt-2 text-[14px] leading-[1.6] text-[#B8C7D1] flex-1">
                  Setlist-ul următor, tonalitățile și modificările tale se păstrează în browser pentru acces instant.
                </p>
                <span className="mt-5 text-[13px] font-medium text-[#B8C7D1]/80">
                  {setlistOptions.length}{' '}
                  {setlistOptions.length === 1 ? 'program disponibil' : 'programe disponibile'} acum
                </span>
              </div>
            </ScrollReveal>

            <ScrollReveal rootRef={scrollRef} delayMs={160}>
              <div className="h-full border-t border-[#8FB3C8]/30 pt-6 flex flex-col">
                <FileDown className="w-5 h-5 text-[#8FB3C8] mb-4" strokeWidth={1.8} />
                <h3 className="text-[18px] font-bold tracking-[-0.015em] text-[#E6EBEF]">
                  Export complet
                </h3>
                <p className="mt-2 text-[14px] leading-[1.6] text-[#B8C7D1] flex-1">
                  Generează PDF pentru tablă, încarcă acorduri în PCO și exportă click track-ul WAV sau MP4.
                </p>
                <button
                  type="button"
                  onClick={() => handleEnter()}
                  className="mt-5 inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#8FB3C8] hover:text-[#E6EBEF] transition-colors self-start focus-visible:outline-none focus-visible:underline"
                >
                  <span>Intră în Studio</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </ScrollReveal>
          </div>
        </div>
      </section>

      {/* Bold Closing CTA Row */}
      <section className="bg-[#E6EBEF]">
        <div className="mx-auto w-full max-w-[1160px] px-6 sm:px-10 py-14 sm:py-20">
          <ScrollReveal rootRef={scrollRef}>
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-8 pb-12 border-b border-[#C9D3DC]">
              <h2 className="text-[clamp(1.9rem,4vw,3rem)] font-extrabold tracking-[-0.032em] text-[#2E3440] leading-[1.08]">
                Următorul program începe aici.
              </h2>

              <div className="flex flex-wrap items-center gap-3 shrink-0">
                {!hasCompletedSetup && (
                  <button
                    type="button"
                    onClick={() => setIsProfileOpen(true)}
                    className="inline-flex items-center gap-2 h-12 px-5 rounded-xl bg-[#F2F5F7] hover:bg-white border border-[#C9D3DC] text-[#2E3440] text-[14px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3A5A5E]"
                  >
                    Configurează profilul
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setIsCreateBoardOpen(true)}
                  className="sl-btn-sheen group inline-flex items-center gap-2.5 h-12 px-7 rounded-xl bg-[#3A5A5E] hover:bg-[#2F4B4E] text-[#E6EBEF] text-[15px] font-bold shadow-[0_12px_28px_-8px_rgba(46,52,64,0.34)] transition-all hover:-translate-y-0.5 active:translate-y-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2E3440] focus-visible:ring-offset-2 focus-visible:ring-offset-[#E6EBEF]"
                >
                  <span>Creează primul program</span>
                  <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
                </button>
              </div>
            </div>
          </ScrollReveal>

          <footer className="pt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-[12px] text-[#505B69]">
            <div className="flex items-center gap-2">
              <BrandMark className="w-5 h-5" />
              <span className="font-semibold text-[#2E3440]">SetlistMaster</span>
              <span>· Workspace pentru echipe de închinare</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-[#3A5A5E]" />
              <span>
                {isCachedAccount
                  ? 'Sesiune salvată local'
                  : 'Mod invitat · Salvare locală automată'}
              </span>
            </div>
          </footer>
        </div>
      </section>

      {/* Modals wired to real workspace state */}
      <ProfileHubModal
        open={isProfileOpen}
        onOpenChange={setIsProfileOpen}
        onOpenPcoDashboard={() => setIsPcoOpen(true)}
      />

      <CreateBoardModal
        open={isCreateBoardOpen}
        onOpenChange={setIsCreateBoardOpen}
        onCreated={() => handleEnter()}
      />

      <PlanningCenterDashboard
        open={isPcoOpen}
        onOpenChange={(open) => {
          setIsPcoOpen(open)
          if (!open && isPcoConnected) {
            syncUpcomingPcoPlan(false)
          }
        }}
      />
    </div>
  )
}
