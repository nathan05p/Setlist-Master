'use client'

import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { ChevronRight, LoaderCircle } from 'lucide-react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { programOfPlan } from '@/data/bringPlan'
import { useProgramStore } from '@/data/useProgramStore'
import { groupPlans, planDate } from '@/domain/importPlan'
import { normalizeTitle, toLocalDate } from '@/domain/program'
import { FIELD, LABEL, QUIET_BUTTON } from '@/features/song/field'
import { capitalized, dayName } from '@/lib/romanian'
import { cn } from '@/lib/utils'
import { usePcoStore } from '@/store/usePcoStore'
import { planningCenterTexts as t } from './texts'
import { usePlanImport, type ListedPlan } from './usePlanImport'

const DARK_BUTTON =
  'inline-flex h-11 shrink-0 items-center justify-center rounded-full bg-[#1F1F1D] px-6 text-[14px] font-bold text-[#FAF9F6] transition-colors hover:bg-[#354659]'

interface PlanPickerProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

/** The plans in Planning Center; choosing one leads to its program. */
export function PlanPicker({ open, onOpenChange }: PlanPickerProps) {
  const { status, plans, error, hasServerKeys, opening, load, open: openPlan, stop } = usePlanImport()
  const titleRef = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    if (open) void load()
  }, [open, load])

  // The pressed button goes away with what it was for
  const again = () => {
    titleRef.current?.focus()
    void load()
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        // Closing gives up a plan still on its way, so that it does not open a page later
        if (!next) stop()
        onOpenChange(next)
      }}
    >
      <DialogContent
        initialFocus={titleRef}
        className="flex max-h-[min(680px,calc(100dvh-2rem))] w-[calc(100%-1.5rem)] max-w-[520px] flex-col gap-4 bg-[#FAF9F6] p-5 sm:p-6"
        closeButtonClassName="right-3 top-3 size-11 rounded-xl"
      >
        <DialogHeader>
          <DialogTitle
            ref={titleRef}
            tabIndex={-1}
            className="text-balance pr-10 text-[20px] font-extrabold leading-tight tracking-[-0.02em] outline-none"
          >
            {t.title}
          </DialogTitle>
        </DialogHeader>

        {error && (
          <p role="alert" className="rounded-2xl bg-[#F6E4E0] px-4 py-3 text-[15px] font-semibold leading-snug text-[#8A3226]">
            {error}
          </p>
        )}

        {/* Always there, so that a screen reader hears what changes in it */}
        <div role="status" className={cn((status === 'ready' && plans.length > 0) || status === 'connect' || status === 'failed' ? 'sr-only' : 'text-[15px] leading-relaxed text-[#4A4944]')}>
          {status === 'loading' && t.loading}
          {status === 'disabled' && t.disabled}
          {status === 'ready' && plans.length === 0 && (
            <>
              <p className="font-bold text-[#1A1A18]">{t.empty}</p>
              <p>{t.emptyHint}</p>
            </>
          )}
          {opening && t.opening}
        </div>

        {status === 'loading' && <Skeleton />}
        {status === 'connect' && <ConnectForm onConnect={again} />}
        {status === 'connect' && hasServerKeys && (
          <button
            type="button"
            onClick={() => {
              usePcoStore.getState().dropKeys()
              again()
            }}
            className={cn(QUIET_BUTTON, 'self-start')}
          >
            {t.serverKeys}
          </button>
        )}
        {(status === 'failed' || (status === 'connect' && error)) && (
          <button type="button" onClick={again} className={cn(QUIET_BUTTON, 'self-start')}>
            {t.retry}
          </button>
        )}
        {status === 'ready' && plans.length === 0 && (
          <button type="button" onClick={again} className={cn(QUIET_BUTTON, 'self-start')}>
            {t.searchAgain}
          </button>
        )}
        {status === 'ready' && plans.length > 0 && (
          <Plans plans={plans} opening={opening} onChoose={(plan) => void openPlan(plan)} />
        )}
      </DialogContent>
    </Dialog>
  )
}

function Skeleton() {
  return (
    <div aria-hidden="true" className="space-y-2.5">
      {[62, 48, 55].map((width) => (
        <div key={width} className="flex h-[64px] flex-col justify-center gap-2 rounded-2xl bg-[#F5F4F0] px-4 motion-safe:animate-pulse">
          <span className="h-3.5 rounded-full bg-[#DFDDD5]" style={{ width: `${width}%` }} />
          <span className="h-3 w-2/5 rounded-full bg-[#ECE9E2]" />
        </div>
      ))}
    </div>
  )
}

interface PlansProps {
  plans: ListedPlan[]
  opening: string | null
  onChoose: (plan: ListedPlan) => void
}

function Plans({ plans, opening, onChoose }: PlansProps) {
  const id = useId()
  const programs = useProgramStore((s) => s.programs)
  const today = toLocalDate(new Date())
  const { upcoming, past } = useMemo(() => groupPlans(plans, today), [plans, today])

  return (
    <div className="-mx-2 min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-2 pb-1">
      {[
        { name: t.upcoming, list: upcoming },
        { name: t.past, list: past },
      ].map(
        ({ name, list }) =>
          list.length > 0 && (
            <section key={name} aria-labelledby={`${id}-${name}`}>
              <h3 id={`${id}-${name}`} className="mb-2 text-[14px] font-bold text-[#5C5A54]">
                {name}
              </h3>
              <ul className="space-y-2">
                {list.map((plan) => {
                  const date = planDate(plan)
                  const isService = normalizeTitle(plan.title) === normalizeTitle(plan.serviceTypeName)
                  return (
                    <li key={plan.planId}>
                      <button
                        type="button"
                        // Not `disabled`, which would lose the focus
                        aria-disabled={!!opening}
                        aria-busy={opening === plan.planId}
                        onClick={() => onChoose(plan)}
                        className={cn(
                          'flex min-h-[64px] w-full items-center gap-3 rounded-2xl border border-[#DFDDD5] bg-white px-4 py-2.5 text-left transition-[border-color,opacity] hover:border-[#354659] aria-disabled:cursor-default',
                          opening && opening !== plan.planId && 'opacity-50'
                        )}
                      >
                        <span className="min-w-0 flex-1">
                          <span className="block text-[16px] font-bold leading-snug [overflow-wrap:anywhere]">{plan.title}</span>
                          <span className="block text-[14px] leading-snug text-[#5C5A54] [overflow-wrap:anywhere]">
                            {[date ? capitalized(dayName(date, today)) : t.noDate, !isService && plan.serviceTypeName]
                              .filter(Boolean)
                              .join(' · ')}
                          </span>
                        </span>
                        {programOfPlan(programs, plan.planId) && (
                          <span className="shrink-0 text-[13px] font-bold text-[#354659]">{t.already}</span>
                        )}
                        {opening === plan.planId ? (
                          <LoaderCircle aria-hidden="true" className="h-5 w-5 shrink-0 text-[#354659] motion-safe:animate-spin" />
                        ) : (
                          <ChevronRight aria-hidden="true" className="h-5 w-5 shrink-0 text-[#6C6961]" />
                        )}
                      </button>
                    </li>
                  )
                })}
              </ul>
            </section>
          )
      )}
    </div>
  )
}

/** Only for the version that runs on the user's computer; the published one never gets here */
function ConnectForm({ onConnect }: { onConnect: () => void }) {
  const id = useId()
  const [appId, setAppId] = useState('')
  const [secret, setSecret] = useState('')
  const connect = (e: React.FormEvent) => {
    e.preventDefault()
    if (!appId.trim() || !secret.trim()) return
    usePcoStore.getState().setCredentials(appId.trim(), secret.trim())
    onConnect()
  }

  return (
    <form onSubmit={connect} className="space-y-4">
      <p className="text-[15px] leading-relaxed text-[#4A4944]">{t.connect}</p>
      <div>
        <label htmlFor={`${id}-app`} className={LABEL}>
          {t.appId}
        </label>
        <input id={`${id}-app`} required autoComplete="off" value={appId} onChange={(e) => setAppId(e.target.value)} className={FIELD} />
      </div>
      <div>
        <label htmlFor={`${id}-secret`} className={LABEL}>
          {t.secret}
        </label>
        <input
          id={`${id}-secret`}
          type="password"
          required
          autoComplete="off"
          value={secret}
          onChange={(e) => setSecret(e.target.value)}
          className={FIELD}
        />
      </div>
      <button type="submit" className={DARK_BUTTON}>
        {t.connectButton}
      </button>
    </form>
  )
}
