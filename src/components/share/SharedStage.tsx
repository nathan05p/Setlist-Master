'use client'

import React, { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { FileUp, Link2Off } from 'lucide-react'
import { LiveStage } from '@/components/canvas/LiveStage'
import { rowOfLive } from '@/lib/boardSongs'
import { normalizeSteps } from '@/domain/key'
import { decodeShared, type SharedProgram } from '@/lib/shareLink'
import { HOME_HREF } from '@/features/shell/routes'
import { useAuthStore } from '@/store/useAuthStore'

type State =
  | { status: 'loading' }
  | { status: 'none' }
  | { status: 'broken'; source: 'link' | 'file' }
  | { status: 'ready'; shared: SharedProgram }

/** Read-only Live view of a board that arrived in a link or a .setlist file. */
export function SharedStage() {
  const router = useRouter()
  const [state, setState] = useState<State>({ status: 'loading' })

  const load = useCallback(async (code: string, source: 'link' | 'file') => {
    try {
      setState({ status: 'ready', shared: await decodeShared(code) })
    } catch {
      setState({ status: 'broken', source })
    }
  }, [])

  useEffect(() => {
    const read = () => {
      const code = window.location.hash.slice(1)
      if (code) void load(code, 'link')
      else setState({ status: 'none' })
    }
    read()
    window.addEventListener('hashchange', read)
    return () => window.removeEventListener('hashchange', read)
  }, [load])

  const updateShared = (change: (shared: SharedProgram) => Partial<SharedProgram>) =>
    setState((s) =>
      s.status === 'ready' ? { ...s, shared: { ...s.shared, ...change(s.shared) } } : s
    )

  const openApp = useCallback(
    () => router.push(useAuthStore.getState().currentAccount ? HOME_HREF : '/'),
    [router]
  )

  if (state.status === 'loading') {
    return (
      <div className="flex flex-1 items-center justify-center bg-[#161615] text-[#F2F1EC]">
        <p role="status">Se deschide programul…</p>
      </div>
    )
  }

  if (state.status !== 'ready') {
    return (
      <main className="flex flex-1 items-center justify-center overflow-y-auto bg-[#F5F4F0] p-6 text-[#1A1A18]">
        <div className="max-w-md">
          <Link2Off aria-hidden="true" className="mb-5 h-9 w-9 text-[#5C5A54]" />
          <h1 className="text-balance text-2xl font-extrabold tracking-tight">
            {state.status === 'none'
              ? 'Deschide un program primit'
              : state.source === 'link'
                ? 'Linkul este incomplet'
                : 'Fișierul nu poate fi citit'}
          </h1>
          <p className="mt-3 leading-relaxed text-[#4A4944]">
            {state.status === 'none'
              ? 'Alege fișierul .setlist primit de la echipă sau deschide linkul complet din mesaj.'
              : state.source === 'link'
                ? 'Probabil a fost tăiat la copiere. Cere linkul din nou sau deschide fișierul .setlist.'
                : 'Alege un fișier .setlist descărcat din fereastra Partajează.'}
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <label className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl bg-[#1F1F1D] px-5 text-sm font-bold text-[#FAF9F6] hover:bg-[#354659] has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[#354659]">
              <FileUp aria-hidden="true" className="h-4 w-4" />
              Alege fișierul
              <input
                type="file"
                accept=".setlist,text/plain"
                className="sr-only"
                onChange={async (e) => {
                  const file = e.target.files?.[0]
                  e.target.value = ''
                  if (file) await load(await file.text(), 'file')
                }}
              />
            </label>
            <button
              type="button"
              onClick={openApp}
              className="h-11 rounded-xl border border-[#D6D3C9] px-5 text-sm font-bold hover:bg-[#ECE9E2]"
            >
              Deschide SetlistMaster
            </button>
          </div>
        </div>
      </main>
    )
  }

  const { shared } = state
  return (
    <LiveStage
      title={shared.title}
      program={shared.program}
      songs={shared.songs}
      rows={shared.rows}
      loose={shared.loose}
      transpose={(song) => rowOfLive(song, shared.rows)?.steps ?? 0}
      onTranspose={(song, delta) =>
        updateShared(({ rows }) => {
          const row = rowOfLive(song, rows)
          return {
            rows: rows.map((r) => (r === row ? { ...r, steps: normalizeSteps(r.steps + delta) } : r)),
          }
        })
      }
      format={shared.format}
      onFormatChange={(display_format) =>
        updateShared(({ songs }) => ({
          format: display_format,
          songs: songs.map((s) => ({ ...s, display_format })),
        }))
      }
      onExit={openApp}
      exitLabel="Deschide aplicația"
      exitOnEscape={false}
    />
  )
}
