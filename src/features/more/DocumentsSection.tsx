'use client'

import { useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { confirmDelete } from '@/components/ui/feedback'
import { cn } from '@/lib/utils'
import { useAuthStore } from '@/store/useAuthStore'
import { useHubStore } from '@/store/useHubStore'
import { documentsTexts as t } from './texts'

export function DocumentsSection() {
  const accountName = useAuthStore((s) => s.currentAccount?.name)
  const { documents, addDocument, updateDocument, removeDocument } = useHubStore()
  const [selectedId, setSelectedId] = useState(documents[0]?.id || '')
  const [newTitle, setNewTitle] = useState('')
  const active = documents.find((d) => d.id === selectedId) || documents[0]

  const add = (e: React.FormEvent) => {
    e.preventDefault()
    const id = addDocument({
      title: newTitle.trim() || t.defaultTitle,
      category: t.defaultCategory,
      content: '',
      author: accountName || t.defaultAuthor,
    })
    setSelectedId(id)
    setNewTitle('')
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <h1 className="text-[28px] font-extrabold tracking-[-0.03em]">{t.title}</h1>
        <form onSubmit={add} className="flex items-center gap-2">
          <input
            aria-label={t.newTitle}
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder={t.newTitle}
            className="h-11 min-w-0 flex-1 rounded-full border border-[#DFDDD5] bg-[#FAF9F6] px-4 text-[14px]"
          />
          <button
            type="submit"
            className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-full bg-[#1F1F1D] px-5 text-[13px] font-bold text-[#FAF9F6] transition-colors hover:bg-[#354659]"
          >
            <Plus aria-hidden="true" className="h-4 w-4" />
            {t.add}
          </button>
        </form>
      </div>

      {!active ? (
        <p className="text-[15px] text-[#5C5A54]">{t.empty}</p>
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <ul className="space-y-2 lg:col-span-4">
            {documents.map((d) => (
              <li
                key={d.id}
                className={cn(
                  'relative flex items-center justify-between gap-2 rounded-2xl border py-2 pl-4 pr-2 transition-colors',
                  active.id === d.id
                    ? 'border-[#354659] bg-[#354659] text-[#FAF9F6]'
                    : 'border-[#DFDDD5] bg-[#FAF9F6] hover:border-[#354659]'
                )}
              >
                <button
                  type="button"
                  aria-pressed={active.id === d.id}
                  onClick={() => setSelectedId(d.id)}
                  className="min-w-0 flex-1 py-1 text-left after:absolute after:inset-0 after:rounded-2xl"
                >
                  <span className="block truncate text-[14px] font-bold">{d.title}</span>
                  <span className="block text-[13px] opacity-80">{d.category}</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    confirmDelete({
                      title: t.confirmTitle(d.title),
                      description: t.confirmText,
                      onConfirm: () => removeDocument(d.id),
                    })
                  }
                  aria-label={t.remove(d.title)}
                  className="relative z-10 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl opacity-80 hover:bg-black/10 hover:opacity-100"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
          <div className="min-h-[380px] rounded-[24px] border border-[#DFDDD5] bg-[#FAF9F6] p-6 sm:p-8 lg:col-span-8">
            <div className="border-b border-[#DFDDD5] pb-4">
              <input
                aria-label={t.titleLabel}
                value={active.title}
                onChange={(e) => updateDocument(active.id, { title: e.target.value })}
                className="w-full rounded-lg bg-transparent text-[22px] font-extrabold tracking-[-0.02em]"
              />
              <p className="mt-1 text-[13px] text-[#5C5A54]">
                {active.category} · {active.author} · {t.savedHere}
              </p>
            </div>
            <textarea
              key={active.id}
              aria-label={t.contentLabel}
              value={active.content}
              onChange={(e) => updateDocument(active.id, { content: e.target.value })}
              placeholder={t.contentHint}
              rows={14}
              className="mt-5 w-full resize-none rounded-lg bg-transparent text-[15px] leading-[1.7] text-[#33322E] placeholder:text-[#6C6961]"
            />
          </div>
        </div>
      )}
    </div>
  )
}
