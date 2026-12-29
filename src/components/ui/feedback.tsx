'use client'

import React from 'react'
import { create } from 'zustand'
import { CircleAlert, CircleCheck, X } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

interface ConfirmRequest {
  title: string
  description: string
  confirmLabel: string
  /** Red when something is deleted for good */
  isDanger: boolean
  onConfirm: () => void
}

interface ToastMessage {
  id: number
  text: string
  tone: 'success' | 'error'
  action?: { label: string; onClick: () => void }
}

interface FeedbackState {
  confirm: ConfirmRequest | null
  isConfirmOpen: boolean
  toast: ToastMessage | null
}

const useFeedbackStore = create<FeedbackState>(() => ({
  confirm: null,
  isConfirmOpen: false,
  toast: null,
}))

let toastTimer: ReturnType<typeof setTimeout> | undefined
let toastSeq = 0

/** Asks before something is deleted for good. */
export function confirmDelete(
  request: Omit<ConfirmRequest, 'confirmLabel' | 'isDanger'> & { confirmLabel?: string }
) {
  useFeedbackStore.setState({
    confirm: { confirmLabel: 'Șterge', ...request, isDanger: true },
    isConfirmOpen: true,
  })
}

/** Asks before a change that can be undone but replaces some of the user's work. */
export function confirmChange(request: Omit<ConfirmRequest, 'isDanger'>) {
  useFeedbackStore.setState({ confirm: { ...request, isDanger: false }, isConfirmOpen: true })
}

/** Shows a short message; errors stay until they are dismissed. Returns its id. */
export function showToast(
  text: string,
  options: { tone?: ToastMessage['tone']; action?: ToastMessage['action'] } = {}
): number {
  const { tone = 'success', action } = options
  clearTimeout(toastTimer)
  toastSeq += 1
  useFeedbackStore.setState({ toast: { id: toastSeq, text, tone, action } })
  if (tone === 'success') {
    toastTimer = setTimeout(dismissToast, action ? 8000 : 4000)
  }
  return toastSeq
}

export const isToastShown = (id: number) => useFeedbackStore.getState().toast?.id === id

export function dismissToast() {
  clearTimeout(toastTimer)
  useFeedbackStore.setState({ toast: null })
}

/** For a screen where a message of the one before would be in the way; errors stay */
export function dismissSuccess() {
  if (useFeedbackStore.getState().toast?.tone === 'success') dismissToast()
}

/** Mounted once in the app shell. */
export function FeedbackHost() {
  const { confirm, isConfirmOpen, toast } = useFeedbackStore()
  const closeConfirm = () => useFeedbackStore.setState({ isConfirmOpen: false })

  return (
    <>
      <Dialog open={isConfirmOpen} onOpenChange={(open) => !open && closeConfirm()}>
        <DialogContent showCloseButton={false} className="w-[calc(100%-2rem)] max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-lg font-extrabold leading-snug">{confirm?.title}</DialogTitle>
            <DialogDescription>{confirm?.description}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" size="lg" className="h-11 px-4" onClick={closeConfirm}>
              Renunță
            </Button>
            <Button
              size="lg"
              className={cn(
                'h-11 px-4',
                confirm?.isDanger && 'bg-[#A33E2F] text-white hover:bg-[#8A3226]'
              )}
              onClick={() => {
                confirm?.onConfirm()
                closeConfirm()
              }}
            >
              {confirm?.confirmLabel}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <div
        role={toast?.tone === 'error' ? 'alert' : 'status'}
        className="pointer-events-none fixed inset-x-4 z-[210] flex justify-center"
        style={{ bottom: 'calc(5.5rem + env(safe-area-inset-bottom, 0px))' }}
      >
        {toast && (
          <div
            key={toast.id}
            className={cn(
              'pointer-events-auto flex max-w-md items-center gap-3 rounded-2xl py-1 pl-4 pr-1 text-sm font-medium text-[#FAF9F6] shadow-xl animate-in fade-in-0 slide-in-from-bottom-2 duration-200',
              toast.tone === 'error' ? 'bg-[#8A3226]' : 'bg-[#1F1F1D]'
            )}
          >
            {toast.tone === 'error' ? (
              <CircleAlert aria-hidden="true" className="h-4 w-4 shrink-0" />
            ) : (
              <CircleCheck aria-hidden="true" className="h-4 w-4 shrink-0 text-[#B7CBB4]" />
            )}
            <span className="py-1.5">{toast.text}</span>
            {toast.action && (
              <button
                type="button"
                onClick={() => {
                  // First, because the action can have a message of its own
                  dismissToast()
                  toast.action?.onClick()
                }}
                className="h-11 shrink-0 rounded-xl px-3 font-bold underline underline-offset-4 hover:bg-white/10"
              >
                {toast.action.label}
              </button>
            )}
            <button
              type="button"
              aria-label="Închide mesajul"
              onClick={dismissToast}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl hover:bg-white/10"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>
    </>
  )
}
