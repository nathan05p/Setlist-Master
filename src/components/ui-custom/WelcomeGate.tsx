'use client'

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useWorkspaceStore } from '@/store/useWorkspaceStore'
import { useAuthStore } from '@/store/useAuthStore'
import { useLibraryStore } from '@/store/useLibraryStore'
import { useBoardSetlistStore } from '@/store/useBoardSetlistStore'
import { ROLE_LABELS_EN, useProfileStore } from '@/store/useProfileStore'
import { usePcoStore } from '@/store/usePcoStore'
import { checkPcoStatus, fetchPcoPlans, fetchPlanDetails } from '@/lib/pcoApi'
import {
  LandingSetlistOption,
  LandingSetlistSong,
  PREVIEW_SETLIST,
  buildLandingSetlistOptions,
  formatNextSundayRo,
} from '@/lib/landingSetlist'
import { MusicianAvatar } from '@/components/profile/MusicianCharacterSvg'
import { ProfileHubModal } from '@/components/profile/ProfileHubModal'
import { CreateBoardModal } from '@/components/ui-custom/CreateBoardModal'
import { PlanningCenterDashboard } from '@/components/ui-custom/PlanningCenterDashboard'
import {
  BrandMark,
  DiamondCta,
  ScrollReveal,
  SwooshUnderline,
} from '@/components/landing/LandingMotion'
import { LandingIntro } from '@/components/landing/LandingIntro'
import { HeroCanvasArt } from '@/components/landing/HeroCanvasArt'
import { HeroSetlistCard } from '@/components/landing/HeroSetlistCard'
import { WorkflowShowcase } from '@/components/landing/WorkflowShowcase'
import { StudioLiveSplit } from '@/components/landing/StudioLiveSplit'
import { RepertoireMarquee } from '@/components/landing/RepertoireMarquee'
import { LandingFaq } from '@/components/landing/LandingFaq'
import {
  ArrowDown,
  ArrowRight,
  CalendarCheck2,
  FileDown,
  HardDriveDownload,
  Sliders,
} from 'lucide-react'
import { cn } from '@/lib/utils'

export function WelcomeGate() {
  const {
    hasEnteredStudio,
    openHub,
    openAuthModal,
    openCanvas,
    setCurrentSetlistId,
    setCurrentSongId,
    setCurrentBoardId,
    setMode,
  } = useWorkspaceStore()
  const { currentAccount, savedAccounts } = useAuthStore()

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
  const [navTheme, setNavTheme] = useState<'dark' | 'light'>('dark')
  const [selectedSetlistIdx, setSelectedSetlistIdx] = useState(0)
  const [isSyncingPco, setIsSyncingPco] = useState(false)
  const [showCredits, setShowCredits] = useState(false)

  const [isProfileOpen, setIsProfileOpen] = useState(false)
  const [isCreateBoardOpen, setIsCreateBoardOpen] = useState(false)
  const [isPcoOpen, setIsPcoOpen] = useState(false)

  const isPcoConnected = serverConnected || !!(appId && appSecret)
  const isAuthenticated = !!currentAccount
  const isCachedAccount = isAuthenticated || hasCompletedSetup || isPcoConnected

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
        // Silent background sync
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

  useEffect(() => {
    if (!mounted || hasEnteredStudio) return
    syncUpcomingPcoPlan(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mounted, hasEnteredStudio])

  const setlistOptions = useMemo(() => {
    if (!mounted) return []
    // When NOT logged in, always display a clearly labeled example preview
    if (!isAuthenticated) {
      return [
        {
          ...PREVIEW_SETLIST,
          sourceBadge: 'Exemplu · Previzualizare PCO',
          label: formatNextSundayRo(),
          subtitle: 'Program demonstrativ · Autentifică-te pentru planul tău',
        },
      ]
    }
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
    isAuthenticated,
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

    const bands = el.querySelectorAll<HTMLElement>('[data-nav-theme]')
    let detected: 'dark' | 'light' = 'dark'
    bands.forEach((band) => {
      const rect = band.getBoundingClientRect()
      if (rect.top <= 48 && rect.bottom >= 48) {
        detected = band.dataset.navTheme === 'light' ? 'light' : 'dark'
      }
    })
    setNavTheme(detected)
  }

  const scrollToSection = (id: string) => {
    const container = scrollRef.current
    const target = container?.querySelector(`#${id}`) as HTMLElement | null
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }

  if (hasEnteredStudio && !isLeaving) return null

  const requireAuthThen = (action: () => void, tab: 'accounts' | 'signin' | 'signup' = 'signup') => {
    if (!isAuthenticated) {
      openAuthModal(savedAccounts.length > 0 ? 'accounts' : tab)
      return
    }
    action()
  }

  const handleEnter = (action?: () => void) => {
    if (!isAuthenticated) {
      openAuthModal(savedAccounts.length > 0 ? 'accounts' : 'signup')
      return
    }
    if (isLeaving) return
    if (action) {
      action()
      setIsLeaving(true)
      setTimeout(() => {
        openCanvas()
        setIsLeaving(false)
      }, 280)
      return
    }
    setIsLeaving(true)
    setTimeout(() => {
      openHub('boards')
      setIsLeaving(false)
    }, 280)
  }

  const handleOpenOption = (option: LandingSetlistOption) => {
    if (!isAuthenticated) {
      openAuthModal(savedAccounts.length > 0 ? 'accounts' : 'signup')
      return
    }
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
    if (!isAuthenticated) {
      openAuthModal(savedAccounts.length > 0 ? 'accounts' : 'signup')
      return
    }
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
    if (!isAuthenticated) {
      openAuthModal(savedAccounts.length > 0 ? 'accounts' : 'signup')
      return
    }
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

  const firstName = ((currentAccount?.name || profileName) || '').trim().split(/\s+/)[0] || ''
  const activeRoleLabel = ROLE_LABELS_EN[profileRole] || profileRole
  const isNavLight = navTheme === 'light'

  return (
    <div
      ref={scrollRef}
      onScroll={handleScroll}
      className={cn(
        'sl-landing fixed inset-0 z-[45] overflow-y-auto overflow-x-hidden transition-opacity duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]',
        isLeaving ? 'opacity-0 pointer-events-none' : 'opacity-100'
      )}
    >
      {/* Opening Downbeat Entrance Curtain */}
      <LandingIntro onLiftStart={() => setIntroLifting(true)} />

      {/* Minimal Top Scroll Progress Line */}
      <div
        aria-hidden="true"
        className="fixed top-0 left-0 right-0 h-[2px] z-[120] pointer-events-none"
      >
        <div
          className="h-full bg-[#8BA5BE] origin-left transition-transform duration-100 ease-out"
          style={{ transform: `scaleX(${scrollProgress})` }}
        />
      </div>

      {/* Adaptive Glass Pill-Chain Header */}
      <header
        className={cn(
          'sticky top-0 left-0 right-0 z-[110] h-0 overflow-visible pointer-events-none transition-opacity duration-300',
          introLifting ? 'sl-nav-drop' : 'opacity-0'
        )}
        style={{ animationDelay: '160ms' }}
      >
        <div className="mx-auto w-full max-w-[1260px] px-4 sm:px-8 pt-4 flex items-center justify-between gap-3">
          {/* Brand Pill */}
          <button
            type="button"
            onClick={() => scrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' })}
            className={cn(
              'pointer-events-auto inline-flex items-center gap-2.5 pl-2.5 pr-4 py-2 rounded-full transition-all duration-300',
              isNavLight
                ? 'sl-pill-nav-light text-[#1A1A18]'
                : 'sl-pill-nav-dark text-[#FAF9F6]'
            )}
          >
            <BrandMark tone={isNavLight ? 'dark' : 'light'} className="w-8 h-6" />
            <span className="text-[13px] font-extrabold tracking-[-0.02em]">
              SetlistMaster
            </span>
          </button>

          {/* Center Connected Pill-Chain Nav */}
          <nav
            aria-label="Navigare principală"
            className={cn(
              'pointer-events-auto hidden md:flex items-center gap-1 p-1.5 rounded-full transition-all duration-300',
              isNavLight
                ? 'sl-pill-nav-light text-[#1A1A18]'
                : 'sl-pill-nav-dark text-[#FAF9F6]'
            )}
          >
            {[
              { label: 'Flux', id: 'flux' },
              { label: 'Studio / Live', id: 'comparatie' },
              { label: 'Sincronizare', id: 'sync' },
              { label: 'Întrebări', id: 'faq' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => scrollToSection(item.id)}
                className={cn(
                  'sl-thermal-link px-3.5 py-1.5 rounded-full text-[12px] font-bold transition-colors',
                  isNavLight
                    ? 'hover:bg-[#ECE9E2] text-[#1A1A18]'
                    : 'hover:bg-white/10 text-[#FAF9F6]'
                )}
              >
                {item.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setIsPcoOpen(true)}
              className={cn(
                'inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-[12px] font-bold transition-colors',
                isNavLight
                  ? 'hover:bg-[#ECE9E2] text-[#354659]'
                  : 'hover:bg-white/10 text-[#8BA5BE]'
              )}
            >
              <span>PCO</span>
              {isPcoConnected && (
                <span className="w-1.5 h-1.5 rounded-full bg-[#9BB099]" />
              )}
            </button>
          </nav>

          {/* Right Account + Primary Auth / Hub CTA Pill */}
          <div className="pointer-events-auto flex items-center gap-2">
            {isAuthenticated ? (
              <button
                type="button"
                onClick={() => openAuthModal('accounts')}
                title={`${currentAccount?.name} (${currentAccount?.role}) — Schimbă contul`}
                className={cn(
                  'hidden sm:inline-flex items-center gap-2 pl-1.5 pr-3 py-1.5 rounded-full transition-all duration-300',
                  isNavLight
                    ? 'sl-pill-nav-light text-[#1A1A18]'
                    : 'sl-pill-nav-dark text-[#FAF9F6]'
                )}
              >
                <MusicianAvatar size="sm" className="w-6 h-6" />
                <span className="text-[12px] font-bold max-w-[100px] truncate">
                  {firstName}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => openAuthModal(savedAccounts.length > 0 ? 'accounts' : 'signin')}
                className={cn(
                  'hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-full text-[12px] font-bold transition-all duration-300',
                  isNavLight
                    ? 'sl-pill-nav-light text-[#1A1A18] hover:bg-white'
                    : 'sl-pill-nav-dark text-[#FAF9F6] hover:bg-white/14'
                )}
              >
                <Sliders className="w-3.5 h-3.5" />
                <span>Autentificare</span>
              </button>
            )}

            <button
              type="button"
              onClick={() =>
                isAuthenticated
                  ? openHub('boards')
                  : openAuthModal(savedAccounts.length > 0 ? 'accounts' : 'signup')
              }
              className={cn(
                'sl-btn-sheen inline-flex items-center gap-1.5 h-10 px-4 sm:px-5 rounded-full text-[12px] font-bold transition-all hover:-translate-y-0.5 active:translate-y-0',
                isNavLight
                  ? 'bg-[#1F1F1D] hover:bg-[#354659] text-[#FAF9F6]'
                  : 'bg-[#FAF9F6] hover:bg-[#ECE9E2] text-[#1F1F1D]'
              )}
            >
              <span>{isAuthenticated ? 'Deschide Hub' : 'Creează cont'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </header>

      {/* ================================================================
          BAND 1: HERO — Obsidian Canvas, Crisp Bold Typography & Setlist Card
          ================================================================ */}
      <section
        data-nav-theme="dark"
        className="relative min-h-[100svh] bg-[#1F1F1D] text-[#FAF9F6] overflow-hidden flex flex-col justify-center"
      >
        {/* Subtle Virtual Canvas Sketching Background Animation */}
        <HeroCanvasArt active={introLifting} />

        {/* Quiet Slate & Warm Brass Ambient Depth */}
        <div
          aria-hidden="true"
          className="sl-glass-orb pointer-events-none absolute -top-28 left-[24%] w-[620px] h-[620px] rounded-full opacity-35 blur-3xl"
          style={{
            background:
              'radial-gradient(circle at 40% 40%, rgba(139,165,190,0.48) 0%, rgba(53,70,89,0.22) 45%, transparent 74%)',
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-[-160px] right-[-60px] w-[460px] h-[460px] rounded-full opacity-20 blur-3xl"
          style={{
            background: 'radial-gradient(circle, #8E7334 0%, transparent 72%)',
          }}
        />

        {/* Subtle Cropped Background Watermark */}
        <div
          aria-hidden="true"
          className="pointer-events-none select-none absolute bottom-[-0.18em] left-1/2 -translate-x-1/2 whitespace-nowrap font-extrabold uppercase tracking-[-0.055em] leading-none text-[clamp(7rem,22vw,22rem)] text-[#FAF9F6]/[0.025]"
        >
          SETLIST
        </div>

        <div className="relative z-10 mx-auto w-full max-w-[1260px] px-6 sm:px-10 pt-28 sm:pt-32 pb-14 sm:pb-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-10 items-center">
            {/* Left Bold Minimalist Column */}
            <div className="lg:col-span-6 relative">
              <div
                className={cn(
                  'inline-flex items-center gap-2 mb-6',
                  introLifting ? 'sl-hero-fade' : 'opacity-0'
                )}
                style={{ animationDelay: '110ms' }}
              >
                <span className="px-3.5 py-1.5 rounded-full bg-white/[0.08] border border-white/[0.14] text-[#C8C5BA] text-[11px] font-bold uppercase tracking-[0.12em]">
                  Studio pentru muzicieni
                </span>
                <span
                  className="sl-sticker px-3 py-1 rounded-full bg-[#354659] text-[#FAF9F6] text-[11px] font-bold"
                  style={{ ['--sl-rot' as string]: '-2.5deg' }}
                >
                  gata de scenă
                </span>
              </div>

              <h1 className="text-[clamp(2.35rem,4.7vw,4.15rem)] font-extrabold leading-[1.03] tracking-[-0.04em] text-[#FAF9F6]">
                <span className="overflow-hidden block pb-[0.04em]">
                  <span
                    className={cn(introLifting ? 'sl-hero-mask-line' : 'block opacity-0')}
                    style={{ animationDelay: '160ms' }}
                  >
                    {isCachedAccount && firstName ? 'Duminica ta,' : 'Duminica,'}
                  </span>
                </span>
                <span className="overflow-hidden block pb-[0.05em]">
                  <span
                    className={cn(introLifting ? 'sl-hero-mask-line' : 'block opacity-0')}
                    style={{ animationDelay: '240ms' }}
                  >
                    <span className="relative inline-block text-[#8BA5BE]">
                      {isCachedAccount && firstName ? 'gata de cântat' : 'orchestrată'}
                      <SwooshUnderline color="#8E7334" className="mt-[2px]" />
                    </span>
                  </span>
                </span>
                <span className="overflow-hidden block pt-1">
                  <span
                    className={cn(introLifting ? 'sl-hero-mask-line' : 'block opacity-0')}
                    style={{ animationDelay: '320ms' }}
                  >
                    dintr&#8209;un singur loc.
                  </span>
                </span>
              </h1>

              <p
                className={cn(
                  'mt-7 text-[16px] sm:text-[17.5px] leading-[1.6] text-[#C8C5BA] max-w-[44ch]',
                  introLifting ? 'sl-hero-fade' : 'opacity-0'
                )}
                style={{ animationDelay: '400ms' }}
              >
                {isCachedAccount && firstName
                  ? `Salut, ${firstName}. Programul tău este păstrat local și pregătit pentru repetiție, acorduri și modul Live.`
                  : 'Programe, acorduri interactive, idei audio și click live pentru echipa de închinare — minimalist, rapid și clar.'}
              </p>

              {/* CTA Row — Logical Auth-First Placement */}
              <div
                className={cn(
                  'mt-9 flex flex-wrap items-center gap-3.5',
                  introLifting ? 'sl-hero-fade' : 'opacity-0'
                )}
                style={{ animationDelay: '470ms' }}
              >
                {isAuthenticated ? (
                  <>
                    <button
                      type="button"
                      onClick={() => openHub('boards')}
                      className="sl-btn-sheen group inline-flex items-center gap-2.5 h-12 px-7 rounded-full bg-[#FAF9F6] hover:bg-[#ECE9E2] text-[#1F1F1D] text-[14px] font-bold shadow-[0_14px_32px_-10px_rgba(0,0,0,0.45)] transition-all hover:-translate-y-0.5 active:translate-y-0"
                    >
                      <span>Deschide Studio Hub</span>
                      <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                    </button>

                    <button
                      type="button"
                      onClick={() => setIsCreateBoardOpen(true)}
                      className="sl-pill-nav-dark inline-flex items-center gap-2 h-12 px-6 rounded-full text-[#FAF9F6] hover:bg-white/14 text-[14px] font-bold transition-colors"
                    >
                      <span>Tablă nouă</span>
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => openAuthModal('signup')}
                      className="sl-btn-sheen group inline-flex items-center gap-2.5 h-12 px-7 rounded-full bg-[#FAF9F6] hover:bg-[#ECE9E2] text-[#1F1F1D] text-[14px] font-bold shadow-[0_14px_32px_-10px_rgba(0,0,0,0.45)] transition-all hover:-translate-y-0.5 active:translate-y-0"
                    >
                      <span>Creează cont gratuit</span>
                      <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                    </button>

                    <button
                      type="button"
                      onClick={() => scrollToSection('flux')}
                      className="sl-pill-nav-dark inline-flex items-center gap-2 h-12 px-6 rounded-full text-[#FAF9F6] hover:bg-white/14 text-[14px] font-bold transition-colors"
                    >
                      <span>Vezi demo interactiv</span>
                    </button>
                  </>
                )}
              </div>

              {/* Status note */}
              <div
                className={cn(
                  'mt-6 flex flex-wrap items-center gap-x-4 gap-y-2 text-[12.5px] text-[#A5A29A]',
                  introLifting ? 'sl-hero-fade' : 'opacity-0'
                )}
                style={{ animationDelay: '540ms' }}
              >
                {isAuthenticated ? (
                  <span className="inline-flex items-center gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#9BB099]" />
                    <span>
                      Conectat ca {currentAccount?.name}
                      {isPcoConnected
                        ? ` · Planning Center activ${orgName ? ` (${orgName})` : ''}`
                        : ` · ${currentAccount?.role || activeRoleLabel}`}
                    </span>
                  </span>
                ) : (
                  <span>
                    Ai deja cont?{' '}
                    <button
                      type="button"
                      onClick={() => openAuthModal(savedAccounts.length > 0 ? 'accounts' : 'signin')}
                      className="text-[#FAF9F6] font-semibold underline underline-offset-4 hover:text-[#8BA5BE]"
                    >
                      Autentifică-te
                    </button>{' '}
                    ca să creezi programe și să intri pe tablă.
                  </span>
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

          {/* Minimal Circular Scroll Prompt */}
          <div className="mt-12 flex items-center justify-between">
            <button
              type="button"
              onClick={() => scrollToSection('manifest')}
              aria-label="Derulează în jos"
              className="group w-10 h-10 rounded-full border border-white/20 flex items-center justify-center text-[#C8C5BA] hover:bg-[#FAF9F6] hover:text-[#1F1F1D] transition-all"
            >
              <ArrowDown className="w-4 h-4 transition-transform group-hover:translate-y-0.5" />
            </button>
            <span className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#A5A29A]">
              SetlistMaster · Studio Monochrome
            </span>
          </div>
        </div>
      </section>

      {/* ================================================================
          BAND 2: STATEMENT & 4-COLUMN HAIRLINE METRIC STRIP
          ================================================================ */}
      <section
        id="manifest"
        data-nav-theme="dark"
        className="bg-[#1A1A18] text-[#FAF9F6] border-b border-white/[0.08]"
      >
        <div className="mx-auto w-full max-w-[1220px] px-6 sm:px-10 py-20 sm:py-26">
          <ScrollReveal rootRef={scrollRef}>
            <div className="max-w-[860px]">
              <span className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.14em] text-[#8E7334] mb-5">
                <span className="w-5 h-[1.5px] bg-[#8E7334]" />
                Fiecare notă contează
              </span>
              <h2 className="text-[clamp(2rem,4.2vw,3.55rem)] font-extrabold leading-[1.06] tracking-[-0.035em]">
                Fiecare repetiție e precisă.{' '}
                <span className="text-[#8BA5BE]">
                  Iar pe scenă, totul rămâne clar.
                </span>
              </h2>
            </div>
          </ScrollReveal>

          {/* 4-Column Tabular Hairline Metrics */}
          <div className="mt-14 grid grid-cols-2 lg:grid-cols-4 border-t border-white/12">
            {[
              {
                num: '03',
                label: 'Moduri clare: Studio, Repetiție, Live',
                color: '#FAF9F6',
              },
              {
                num: songs.length > 0 ? String(songs.length).padStart(2, '0') : '41+',
                label:
                  songs.length > 0
                    ? 'Piese în biblioteca ta locală'
                    : 'Acorduri smart cu redare reală',
                color: '#8BA5BE',
              },
              {
                num: String(Math.max(1, setlistOptions.length)).padStart(2, '0'),
                label: 'Programe gata de deschis acum',
                color: '#D9CCA8',
              },
              {
                num: '0ms',
                label: 'Latență offline · Cache inteligent',
                color: '#9BB099',
              },
            ].map((stat, i) => (
              <ScrollReveal key={stat.label} rootRef={scrollRef} delayMs={i * 60}>
                <div className="pt-8 pb-4 pr-6 lg:border-r lg:last:border-r-0 lg:pl-6 lg:first:pl-0 border-white/12">
                  <div
                    className="font-mono text-[clamp(2.5rem,5.2vw,4.2rem)] font-bold leading-[0.9] tabular-nums tracking-[-0.04em]"
                    style={{ color: stat.color }}
                  >
                    {stat.num}
                  </div>
                  <p className="mt-4 text-[12px] font-bold uppercase tracking-[0.08em] text-[#A5A29A] max-w-[20ch]">
                    {stat.label}
                  </p>
                </div>
              </ScrollReveal>
            ))}
          </div>
        </div>
      </section>

      {/* ================================================================
          BAND 3: ELASTIC FANNED DECK + 3 INTERACTIVE STUDIO CARDS
          ================================================================ */}
      <div data-nav-theme="light">
        <WorkflowShowcase rootRef={scrollRef} />
      </div>

      {/* ================================================================
          BAND 4: INTERACTIVE STUDIO | LIVE SPLIT COMPARISON
          ================================================================ */}
      <div data-nav-theme="dark">
        <StudioLiveSplit rootRef={scrollRef} onOpenStudio={() => handleEnter()} />
      </div>

      {/* ================================================================
          BAND 5: WARM STONE SYNC & CAPABILITIES BAND
          ================================================================ */}
      <section
        id="sync"
        data-nav-theme="light"
        className="bg-[#ECE9E2] text-[#1A1A18] border-b border-[#DFDDD5]"
      >
        <div className="mx-auto w-full max-w-[1220px] px-6 sm:px-10 py-20 sm:py-24">
          <ScrollReveal rootRef={scrollRef}>
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-14">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#706E67] block mb-3">
                  Sincronizare & Export
                </span>
                <h2 className="text-[clamp(1.95rem,3.8vw,3.15rem)] font-extrabold leading-[1.04] tracking-[-0.03em] text-[#1A1A18]">
                  Construit pentru{' '}
                  <span className="text-[#354659]">repetiție și scenă.</span>
                </h2>
              </div>
              <p className="text-[15px] leading-[1.6] text-[#6C6961] max-w-[40ch]">
                Tot ce ai nevoie înainte de program rămâne rapid, coerent și
                disponibil inclusiv fără conexiune la internet.
              </p>
            </div>
          </ScrollReveal>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 sm:gap-6">
            {/* Card 1: Crisp Paper */}
            <ScrollReveal rootRef={scrollRef} delayMs={0}>
              <div className="h-full rounded-[22px] bg-[#FAF9F6] p-7 sm:p-8 flex flex-col justify-between border border-[#DFDDD5] shadow-[0_14px_34px_-24px_rgba(26,26,24,0.2)]">
                <div>
                  <div className="flex items-center justify-between mb-6">
                    <span className="font-mono text-[11px] font-bold text-[#706E67]">
                      01 · SYNC
                    </span>
                    <CalendarCheck2 className="w-5 h-5 text-[#354659]" strokeWidth={1.8} />
                  </div>
                  <h3 className="text-[22px] font-extrabold tracking-[-0.02em] text-[#1A1A18]">
                    Planning Center
                  </h3>
                  <p className="mt-3 text-[14.5px] leading-[1.6] text-[#6C6961]">
                    Importă planurile următoare, echipa și fișierele ChordPro direct
                    în programul de duminică.
                  </p>
                </div>
                <div className="mt-8 pt-5 border-t border-[#DFDDD5]">
                  <DiamondCta
                    label={isPcoConnected ? 'Deschide PCO' : 'Conectează PCO'}
                    onClick={() => setIsPcoOpen(true)}
                    tone="mint"
                  />
                </div>
              </div>
            </ScrollReveal>

            {/* Card 2: Obsidian Graphite */}
            <ScrollReveal rootRef={scrollRef} delayMs={70}>
              <div className="h-full rounded-[22px] bg-[#1F1F1D] text-[#FAF9F6] p-7 sm:p-8 flex flex-col justify-between shadow-[0_20px_44px_-22px_rgba(26,26,24,0.42)]">
                <div>
                  <div className="flex items-center justify-between mb-6">
                    <span className="font-mono text-[11px] font-bold text-[#A5A29A]">
                      02 · OFFLINE
                    </span>
                    <HardDriveDownload className="w-5 h-5 text-[#8BA5BE]" strokeWidth={1.8} />
                  </div>
                  <h3 className="text-[22px] font-extrabold tracking-[-0.02em] text-[#FAF9F6]">
                    Cache inteligent local
                  </h3>
                  <p className="mt-3 text-[14.5px] leading-[1.6] text-[#C8C5BA]">
                    Setlist-ul următor, tonalitățile și modificările tale se păstrează
                    în browser pentru acces instant.
                  </p>
                </div>
                <div className="mt-8 pt-5 border-t border-white/12 flex items-center justify-between">
                  <span className="text-[12px] font-mono uppercase tracking-[0.08em] text-[#9BB099]">
                    {setlistOptions.length}{' '}
                    {setlistOptions.length === 1 ? 'program' : 'programe'} live
                  </span>
                  <span className="w-2 h-2 rounded-full bg-[#9BB099]" />
                </div>
              </div>
            </ScrollReveal>

            {/* Card 3: Muted Slate */}
            <ScrollReveal rootRef={scrollRef} delayMs={140}>
              <div className="h-full rounded-[22px] bg-[#354659] text-[#FAF9F6] p-7 sm:p-8 flex flex-col justify-between shadow-[0_20px_44px_-22px_rgba(26,26,24,0.34)]">
                <div>
                  <div className="flex items-center justify-between mb-6">
                    <span className="font-mono text-[11px] font-bold text-[#D0DCE8]/80">
                      03 · EXPORT
                    </span>
                    <FileDown className="w-5 h-5 text-[#D9CCA8]" strokeWidth={1.8} />
                  </div>
                  <h3 className="text-[22px] font-extrabold tracking-[-0.02em] text-[#FAF9F6]">
                    Export complet
                  </h3>
                  <p className="mt-3 text-[14.5px] leading-[1.6] text-[#D0DCE8]/90">
                    Generează PDF pentru tablă, încarcă acorduri în PCO și exportă
                    click track-ul WAV sau MP4.
                  </p>
                </div>
                <div className="mt-8 pt-5 border-t border-white/16">
                  <DiamondCta
                    label="Intră în Studio"
                    onClick={() => handleEnter()}
                    tone="light"
                  />
                </div>
              </div>
            </ScrollReveal>
          </div>
        </div>
      </section>

      {/* ================================================================
          BAND 6: 2-COLUMN VERTICAL INFINITE MARQUEE
          ================================================================ */}
      <div data-nav-theme="dark">
        <RepertoireMarquee rootRef={scrollRef} onOpenStudio={() => handleEnter()} />
      </div>

      {/* ================================================================
          BAND 7: HAIRLINE ACCORDION FAQ
          ================================================================ */}
      <div data-nav-theme="light">
        <LandingFaq rootRef={scrollRef} />
      </div>

      {/* ================================================================
          BAND 8: ROUNDED-TOP ARCHITECTURAL FOOTER + BOLD WORDMARK
          ================================================================ */}
      <div data-nav-theme="light" className="bg-[#F5F4F0] pt-4">
        <footer
          data-nav-theme="dark"
          className="relative rounded-t-[36px] sm:rounded-t-[48px] overflow-hidden bg-[#1F1F1D] text-[#FAF9F6]"
        >
          <div className="mx-auto w-full max-w-[1220px] px-6 sm:px-10 pt-16 sm:pt-20 pb-8">
            {/* Top Closing CTA */}
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8 pb-14 border-b border-white/12">
              <div>
                <span className="inline-flex items-center px-3.5 py-1 rounded-full bg-white/10 text-[#C8C5BA] text-[11px] font-bold uppercase tracking-[0.12em] mb-5">
                  Gata de repetiție?
                </span>
                <h2 className="text-[clamp(2.1rem,4.6vw,3.9rem)] font-extrabold leading-[1.02] tracking-[-0.035em]">
                  Următorul program începe{' '}
                  <span className="text-[#8BA5BE]">aici.</span>
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-3 shrink-0">
                {!hasCompletedSetup && (
                  <button
                    type="button"
                    onClick={() => setIsProfileOpen(true)}
                    className="inline-flex items-center gap-2 h-12 px-5 rounded-full bg-white/10 hover:bg-white/16 border border-white/16 text-[#FAF9F6] text-[13px] font-bold transition-colors"
                  >
                    Configurează profilul
                  </button>
                )}

                <button
                  type="button"
                  onClick={() =>
                    requireAuthThen(() => setIsCreateBoardOpen(true), 'signup')
                  }
                  className="sl-btn-sheen group inline-flex items-center gap-2.5 h-12 px-7 rounded-full bg-[#FAF9F6] hover:bg-[#ECE9E2] text-[#1F1F1D] text-[14px] font-bold transition-all hover:-translate-y-0.5 active:translate-y-0"
                >
                  <span>
                    {isAuthenticated ? 'Creează o tablă nouă' : 'Creează cont gratuit'}
                  </span>
                  <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                </button>
              </div>
            </div>

            {/* 3-Column Utility Grid */}
            <div className="py-10 grid grid-cols-1 sm:grid-cols-3 gap-8 text-[13px]">
              <div>
                <span className="inline-block px-3 py-1 rounded-full bg-white/[0.07] text-[#C8C5BA] text-[11px] font-bold uppercase tracking-[0.1em] mb-3">
                  platformă
                </span>
                <p className="text-[#A5A29A] leading-relaxed max-w-[28ch]">
                  SetlistMaster — Workspace vizual pentru echipe de închinare și
                  Music Directors.
                </p>
              </div>

              <div>
                <span className="inline-block px-3 py-1 rounded-full bg-white/[0.07] text-[#C8C5BA] text-[11px] font-bold uppercase tracking-[0.1em] mb-3">
                  navigare
                </span>
                <ul className="space-y-1.5 text-[#FAF9F6]/85 font-semibold">
                  <li>
                    <button
                      type="button"
                      onClick={() => scrollToSection('flux')}
                      className="hover:text-[#8BA5BE] transition-colors"
                    >
                      Unelte & Flux
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => scrollToSection('comparatie')}
                      className="hover:text-[#8BA5BE] transition-colors"
                    >
                      Studio vs Live
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => setIsPcoOpen(true)}
                      className="hover:text-[#8BA5BE] transition-colors"
                    >
                      Planning Center
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => scrollToSection('faq')}
                      className="hover:text-[#8BA5BE] transition-colors"
                    >
                      Întrebări frecvente
                    </button>
                  </li>
                </ul>
              </div>

              <div className="flex flex-col sm:items-end justify-between gap-4">
                <div className="flex items-center gap-2 text-[#C8C5BA]">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#9BB099]" />
                  <span>
                    {isCachedAccount
                      ? 'Sesiune salvată local'
                      : 'Mod invitat · Salvare locală automată'}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => setShowCredits((c) => !c)}
                  className="self-start sm:self-end px-3.5 py-1.5 rounded-full bg-white/[0.08] hover:bg-[#354659] text-[#C8C5BA] hover:text-[#FAF9F6] text-[11px] font-bold uppercase tracking-[0.1em] transition-colors"
                >
                  {showCredits ? 'Studio Monochrome · SetlistMaster' : 'credits'}
                </button>
              </div>
            </div>
          </div>

          {/* Crisp Bold Cropped Display Wordmark */}
          <div
            aria-hidden="true"
            className="w-full overflow-hidden select-none leading-[0.82] pt-2 px-4 text-center"
          >
            <span className="block font-extrabold text-[clamp(2.4rem,10.8vw,10.5rem)] tracking-[-0.045em] text-[#FAF9F6]/[0.92] translate-y-[16%] whitespace-nowrap">
              SetlistMaster
            </span>
          </div>
        </footer>
      </div>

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
