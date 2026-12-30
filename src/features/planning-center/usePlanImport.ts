import { useCallback, useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { showToast } from '@/components/ui/feedback'
import { bringPlan } from '@/data/bringPlan'
import type { PlanInfo } from '@/domain/importPlan'
import { programHref } from '@/features/shell/routes'
import { checkPcoStatus, fetchPcoPlans } from '@/lib/pcoApi'
import type { PcoPlan } from '@/store/usePcoStore'
import { planningCenterTexts as t } from './texts'

export type ListedPlan = PlanInfo & { isPast?: boolean }

export const planInfo = ({ id, ...plan }: PcoPlan): ListedPlan => ({ ...plan, planId: id })

/** What the server said, or that it could not be reached: the browser's own words are not for the user */
export const messageOf = (error: unknown): string =>
  error instanceof TypeError || error instanceof SyntaxError || !(error instanceof Error) ? t.unreachable : error.message

/** 'connect' = the server has answered that it has no keys, or that Planning Center refused them */
type Status = 'loading' | 'ready' | 'disabled' | 'connect' | 'failed'

/** The plans of the church, and the way from one of them to its program. */
export function usePlanImport() {
  const router = useRouter()
  const [status, setStatus] = useState<Status>('loading')
  const [plans, setPlans] = useState<ListedPlan[]>([])
  const [error, setError] = useState<string | null>(null)
  /** The keys saved here were refused, and the server has its own */
  const [hasServerKeys, setHasServerKeys] = useState(false)
  /** The plan being brought; it stays so until the page of its program is shown */
  const [opening, setOpening] = useState<string | null>(null)
  // Whatever was started before the last stop no longer counts
  const run = useRef(0)
  const isOpening = useRef(false)

  const stop = useCallback(() => {
    run.current += 1
    isOpening.current = false
    setOpening(null)
    setError(null)
  }, [])
  useEffect(() => stop, [stop])

  const load = useCallback(async () => {
    stop()
    const id = run.current
    const settle = (next: Status, message: string | null = null) => {
      if (id !== run.current) return
      setStatus(next)
      setError(message)
    }
    settle('loading')
    try {
      const answer = await checkPcoStatus()
      if (answer.source === 'disabled') return settle('disabled')
      if (!answer.configured) {
        if (id === run.current) setHasServerKeys(!!answer.hasServerKeys)
        return settle('connect', answer.error ?? null)
      }
      const found = await fetchPcoPlans()
      if (id === run.current) setPlans(found.plans.map(planInfo))
      settle('ready')
    } catch (e) {
      settle('failed', messageOf(e))
    }
  }, [stop])

  /** Brings the plan and goes to its program; null when it was given up or could not be brought */
  const open = useCallback(
    async (plan: PlanInfo): Promise<{ programId: string; newCount: number } | null> => {
      if (isOpening.current) return null
      isOpening.current = true
      const id = run.current
      setOpening(plan.planId)
      setError(null)
      try {
        const brought = await bringPlan(plan, () => id !== run.current)
        if (!brought) return null
        const { programId, isNew, newCount, filled, failedCount } = brought
        if (filled.length) showToast(t.chordsBrought(filled.map((s) => s.title)))
        // What could not be asked for is named on the page of the program
        else if (!isNew && !newCount && !failedCount) showToast(t.nothingNew)
        router.push(programHref(programId, isNew ? 'intrare' : 'fir'))
        return { programId, newCount }
      } catch (e) {
        if (id === run.current) {
          isOpening.current = false
          setOpening(null)
          setError(`${t.notBrought(plan.title)} ${messageOf(e)}`)
        }
        return null
      }
    },
    [router]
  )

  return { status, plans, error, hasServerKeys, opening, load, open, stop }
}
