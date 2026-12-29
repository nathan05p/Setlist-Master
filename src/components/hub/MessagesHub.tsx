'use client'

import React, { useMemo, useState } from 'react'
import { useHubStore, type SharedAttachment } from '@/store/useHubStore'
import { useAuthStore } from '@/store/useAuthStore'
import { useProgramStore } from '@/data/useProgramStore'
import { songsForProgram } from '@/domain/program'
import { useLibraryStore } from '@/store/useLibraryStore'
import { getInitials } from '@/store/useProfileStore'
import { cn } from '@/lib/utils'
import {
  Send,
  Users,
  Plus,
  Paperclip,
  LayoutGrid,
  Music,
  FileText,
  FileMusic,
  AlignLeft,
  X,
  ArrowUpRight,
  Search,
} from 'lucide-react'

interface MessagesHubProps {
  onOpenAttachment?: (att: SharedAttachment) => void
}

export function MessagesHub({ onOpenAttachment }: MessagesHubProps) {
  const { currentAccount } = useAuthStore()
  const {
    threads,
    contacts,
    documents,
    audioAssets,
    scores,
    createThread,
    sendMessage,
  } = useHubStore()
  const songs = useLibraryStore((s) => s.songs)
  const programs = useProgramStore((s) => s.programs)

  const [selectedThreadId, setSelectedThreadId] = useState<string>(threads[0]?.id || '')
  const [draftText, setDraftText] = useState('')
  const [pendingAttachment, setPendingAttachment] = useState<SharedAttachment | null>(null)
  const [isAttachOpen, setIsAttachOpen] = useState(false)
  const [isNewGroupOpen, setIsNewGroupOpen] = useState(false)
  const [newGroupName, setNewGroupName] = useState('')
  const [selectedMembers, setSelectedMembers] = useState<string[]>([])
  const [search, setSearch] = useState('')

  const activeThread = useMemo(
    () => threads.find((t) => t.id === selectedThreadId) || threads[0] || null,
    [threads, selectedThreadId]
  )

  const filteredThreads = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return threads
    return threads.filter((t) => t.title.toLowerCase().includes(q))
  }, [threads, search])

  const shareableItems: SharedAttachment[] = useMemo(() => {
    const items: SharedAttachment[] = []
    programs.forEach((p) => {
      const count = songsForProgram(p, songs).length
      items.push({
        type: 'board',
        refId: p.id,
        title: p.title,
        subtitle: `Program · ${count === 1 ? 'o piesă' : `${count} piese`}`,
      })
    })
    audioAssets.forEach((a) =>
      items.push({
        type: 'audio',
        refId: a.id,
        title: a.title,
        subtitle: `${a.kind.toUpperCase()} · ${a.bpm} BPM · Key ${a.songKey}`,
      })
    )
    scores.forEach((s) =>
      items.push({
        type: 'score',
        refId: s.id,
        title: s.title,
        subtitle: `Partitură · Key ${s.songKey} · ${s.bpm} BPM`,
      })
    )
    songs.forEach((s) =>
      items.push({
        type: 'lyrics',
        refId: s.id,
        title: s.title,
        subtitle: `Versuri${s.original_key ? ` · Key ${s.original_key}` : ''}`,
      })
    )
    documents.forEach((d) =>
      items.push({
        type: 'document',
        refId: d.id,
        title: d.title,
        subtitle: `Document · ${d.category}`,
      })
    )
    return items
  }, [programs, audioAssets, scores, songs, documents])

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault()
    if (!activeThread || (!draftText.trim() && !pendingAttachment)) return
    sendMessage({
      threadId: activeThread.id,
      senderId: currentAccount?.id || 'me',
      senderName: currentAccount?.name || 'Music Director',
      text: draftText.trim() || `A partajat: ${pendingAttachment?.title}`,
      attachment: pendingAttachment || undefined,
    })
    setDraftText('')
    setPendingAttachment(null)
    setIsAttachOpen(false)
  }

  const handleCreateGroup = (e: React.FormEvent) => {
    e.preventDefault()
    if (!newGroupName.trim()) return
    const id = createThread({
      type: selectedMembers.length <= 1 ? 'direct' : 'group',
      title: newGroupName,
      memberIds: selectedMembers.length > 0 ? selectedMembers : [contacts[0].id],
    })
    setSelectedThreadId(id)
    setNewGroupName('')
    setSelectedMembers([])
    setIsNewGroupOpen(false)
  }

  const handleStartDirect = (contactId: string, contactName: string) => {
    const existing = threads.find(
      (t) => t.type === 'direct' && t.memberIds.includes(contactId)
    )
    if (existing) {
      setSelectedThreadId(existing.id)
      return
    }
    const id = createThread({
      type: 'direct',
      title: contactName,
      memberIds: [contactId],
    })
    setSelectedThreadId(id)
  }

  const attIcon = (type: SharedAttachment['type']) => {
    switch (type) {
      case 'board':
        return <LayoutGrid className="w-4 h-4" />
      case 'audio':
        return <Music className="w-4 h-4" />
      case 'score':
        return <FileMusic className="w-4 h-4" />
      case 'lyrics':
        return <AlignLeft className="w-4 h-4" />
      default:
        return <FileText className="w-4 h-4" />
    }
  }

  const formatTime = (iso: string) => {
    try {
      return new Date(iso).toLocaleTimeString('ro-RO', {
        hour: '2-digit',
        minute: '2-digit',
      })
    } catch {
      return ''
    }
  }

  return (
    <div>
      <h1 className="text-[28px] font-extrabold tracking-[-0.03em]">Mesaje</h1>
      <p className="mb-5 mt-1 max-w-[70ch] text-[14px] leading-relaxed text-[#4A4944]">
        Previzualizare: contactele și conversațiile sunt exemple, iar ce scrii rămâne pe acest
        dispozitiv. Ca să trimiți ceva echipei, folosește Partajează de pe tablă.
      </p>
      <div className="grid grid-cols-1 lg:grid-cols-12 lg:h-[calc(100dvh-210px)] min-h-[540px] rounded-[24px] overflow-hidden border border-[#DFDDD5] bg-[#FAF9F6] shadow-[0_18px_46px_-26px_rgba(26,26,24,0.22)]">
      {/* Left Sidebar: Threads & Team Contacts */}
      <aside className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-[#DFDDD5] flex flex-col bg-[#F5F4F0] min-h-0">
        <div className="p-4 border-b border-[#DFDDD5]">
          <div className="flex items-center justify-between gap-2 mb-3">
            <h2 className="text-[16px] font-extrabold tracking-[-0.02em] text-[#1A1A18]">
              Conversații
            </h2>
            <button
              type="button"
              onClick={() => setIsNewGroupOpen((v) => !v)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-[#1F1F1D] hover:bg-[#354659] text-[#FAF9F6] text-[12px] font-bold transition-colors"
            >
              <Plus className="w-3 h-3" />
              Grup
            </button>
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#706E67] absolute left-3 top-1/2 -translate-y-1/2" />
            <input aria-label="Caută conversații"
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Caută conversații..."
              className="w-full h-9 pl-8 pr-3 rounded-xl bg-[#FAF9F6] border border-[#DFDDD5] text-[12.5px] text-[#1A1A18] focus:outline-none focus:border-[#354659]"
            />
          </div>

          {isNewGroupOpen && (
            <form
              onSubmit={handleCreateGroup}
              className="mt-3 p-3 rounded-xl bg-[#FAF9F6] border border-[#DFDDD5] space-y-2.5"
            >
              <input aria-label="Nume grup (ex: Repetiție Joi)"
                type="text"
                required
                value={newGroupName}
                onChange={(e) => setNewGroupName(e.target.value)}
                placeholder="Nume grup (ex: Repetiție Joi)"
                className="w-full h-8 px-2.5 rounded-lg border border-[#DFDDD5] text-[12px] bg-white focus:outline-none focus:border-[#354659]"
              />
              <div className="flex flex-wrap gap-1.5">
                {contacts.map((c) => {
                  const picked = selectedMembers.includes(c.id)
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() =>
                        setSelectedMembers((prev) =>
                          prev.includes(c.id)
                            ? prev.filter((id) => id !== c.id)
                            : [...prev, c.id]
                        )
                      }
                      className={cn(
                        'px-2 py-1 rounded-full text-[11px] font-bold border transition-colors',
                        picked
                          ? 'bg-[#354659] border-[#354659] text-[#FAF9F6]'
                          : 'bg-[#F5F4F0] border-[#DFDDD5] text-[#6C6961]'
                      )}
                    >
                      {c.name.split(' ')[0]}
                    </button>
                  )
                })}
              </div>
              <div className="flex justify-end gap-1.5">
                <button
                  type="button"
                  onClick={() => setIsNewGroupOpen(false)}
                  className="px-2.5 py-1 text-[12px] font-bold text-[#6C6961]"
                >
                  Anulează
                </button>
                <button
                  type="submit"
                  className="px-3 py-1 rounded-full bg-[#1F1F1D] text-[#FAF9F6] text-[12px] font-bold"
                >
                  Creează
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Thread List */}
        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {filteredThreads.map((th) => {
            const last = th.messages[th.messages.length - 1]
            const active = activeThread?.id === th.id
            return (
              <button
                key={th.id}
                type="button"
                onClick={() => setSelectedThreadId(th.id)}
                className={cn(
                  'w-full flex items-center gap-3 p-3 rounded-xl text-left transition-colors',
                  active
                    ? 'bg-[#1F1F1D] text-[#FAF9F6]'
                    : 'hover:bg-[#ECE9E2] text-[#1A1A18]'
                )}
              >
                <div
                  className={cn(
                    'w-9 h-9 rounded-xl flex items-center justify-center shrink-0 text-[12px] font-extrabold',
                    active
                      ? 'bg-[#354659] text-[#FAF9F6]'
                      : 'bg-[#ECE9E2] text-[#354659]'
                  )}
                >
                  {th.type === 'group' ? (
                    <Users className="w-4 h-4" />
                  ) : (
                    getInitials(th.title)
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[13px] font-bold truncate">{th.title}</p>
                    {last && (
                      <span className="text-[11px] font-mono opacity-80 shrink-0">
                        {formatTime(last.createdAt)}
                      </span>
                    )}
                  </div>
                  <p className="text-[12px] opacity-70 truncate mt-0.5">
                    {last
                      ? last.attachment
                        ? `Atașament: ${last.attachment.title}`
                        : last.text
                      : `${th.memberIds.length} membri`}
                  </p>
                </div>
              </button>
            )
          })}

          {/* Quick Contacts to Message */}
          <div className="pt-4 px-2 pb-1">
            <p className="text-[12px] font-bold text-[#5C5A54] mb-2">
              Contacte de exemplu
            </p>
            <div className="flex flex-wrap gap-1.5">
              {contacts.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => handleStartDirect(c.id, c.name)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#FAF9F6] border border-[#DFDDD5] hover:border-[#354659] text-[12px] font-bold text-[#1A1A18] transition-colors"
                >
                  {c.name.split(' ')[0]}
                </button>
              ))}
            </div>
          </div>
        </div>
      </aside>

      {/* Right Chat Stream */}
      <div className="lg:col-span-8 flex flex-col min-h-0 bg-[#FAF9F6]">
        {activeThread ? (
          <>
            <div className="px-5 py-4 border-b border-[#DFDDD5] flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-[#ECE9E2] text-[#354659] flex items-center justify-center">
                  {activeThread.type === 'group' ? (
                    <Users className="w-4 h-4" />
                  ) : (
                    <span className="text-[12px] font-extrabold">
                      {getInitials(activeThread.title)}
                    </span>
                  )}
                </div>
                <div>
                  <h3 className="text-[15px] font-extrabold text-[#1A1A18] leading-tight">
                    {activeThread.title}
                  </h3>
                  <p className="text-[12px] text-[#706E67]">
                    {activeThread.type === 'group'
                      ? `${activeThread.memberIds.length + 1} membri · Partajare table, track-uri și versuri`
                      : 'Mesaj direct · Partajare rapidă'}
                  </p>
                </div>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {activeThread.messages.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center text-[#706E67] py-12">
                  <Users className="w-8 h-8 opacity-40 mb-2" />
                  <p className="text-[13.5px] font-bold text-[#1A1A18]">
                    Începe conversația
                  </p>
                  <p className="text-[12px] max-w-[34ch] mt-1">
                    Trimite un mesaj sau atașează o tablă, o piesă, un stem audio sau un
                    document din Studio.
                  </p>
                </div>
              ) : (
                activeThread.messages.map((msg) => {
                  const isMine =
                    msg.senderId === (currentAccount?.id || 'me') ||
                    msg.senderId === 'me'
                  return (
                    <div
                      key={msg.id}
                      className={cn(
                        'flex flex-col max-w-[82%]',
                        isMine ? 'ml-auto items-end' : 'mr-auto items-start'
                      )}
                    >
                      <span className="text-[11px] font-semibold text-[#706E67] mb-1 px-1">
                        {isMine ? 'Tu' : msg.senderName} · {formatTime(msg.createdAt)}
                      </span>
                      <div
                        className={cn(
                          'rounded-2xl px-4 py-2.5 text-[13.5px] leading-relaxed',
                          isMine
                            ? 'bg-[#1F1F1D] text-[#FAF9F6] rounded-br-md'
                            : 'bg-[#ECE9E2] text-[#1A1A18] rounded-bl-md'
                        )}
                      >
                        <p>{msg.text}</p>
                        {msg.attachment && (
                          <button
                            type="button"
                            onClick={() => onOpenAttachment?.(msg.attachment!)}
                            className={cn(
                              'mt-2.5 w-full flex items-center gap-3 p-3 rounded-xl border text-left transition-colors',
                              isMine
                                ? 'bg-white/[0.08] border-white/15 hover:bg-white/[0.14]'
                                : 'bg-[#FAF9F6] border-[#DFDDD5] hover:border-[#354659]'
                            )}
                          >
                            <div
                              className={cn(
                                'w-8 h-8 rounded-lg flex items-center justify-center shrink-0',
                                isMine
                                  ? 'bg-[#354659] text-[#FAF9F6]'
                                  : 'bg-[#ECE9E2] text-[#354659]'
                              )}
                            >
                              {attIcon(msg.attachment.type)}
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="text-[12.5px] font-bold truncate">
                                {msg.attachment.title}
                              </p>
                              <p className="text-[11px] opacity-75 truncate">
                                {msg.attachment.subtitle}
                              </p>
                            </div>
                            <ArrowUpRight className="w-3.5 h-3.5 opacity-70 shrink-0" />
                          </button>
                        )}
                      </div>
                    </div>
                  )
                })
              )}
            </div>

            {/* Composer with Attachment Picker */}
            <div className="p-4 border-t border-[#DFDDD5] bg-[#F5F4F0]">
              {isAttachOpen && (
                <div className="mb-3 p-3 rounded-2xl bg-[#FAF9F6] border border-[#DFDDD5] max-h-[200px] overflow-y-auto">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[13px] font-bold text-[#4A4944]">
                      Partajează din Studio
                    </span>
                    <button
                      type="button"
                      aria-label="Închide lista"
                      onClick={() => setIsAttachOpen(false)}
                      className="p-1 text-[#706E67] hover:text-[#1A1A18]"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {shareableItems.map((it) => (
                      <button
                        key={`${it.type}-${it.refId}`}
                        type="button"
                        onClick={() => {
                          setPendingAttachment(it)
                          setIsAttachOpen(false)
                        }}
                        className="flex items-center gap-2.5 p-2 rounded-xl border border-[#DFDDD5] bg-white hover:border-[#354659] text-left transition-colors"
                      >
                        <span className="text-[#354659] shrink-0">{attIcon(it.type)}</span>
                        <div className="min-w-0 flex-1">
                          <p className="text-[12px] font-bold text-[#1A1A18] truncate">
                            {it.title}
                          </p>
                          <p className="text-[11px] text-[#706E67] truncate">
                            {it.subtitle}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {pendingAttachment && (
                <div className="mb-2.5 inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#354659] text-[#FAF9F6] text-[12px] font-bold">
                  {attIcon(pendingAttachment.type)}
                  <span className="max-w-[220px] truncate">
                    {pendingAttachment.title}
                  </span>
                  <button
                    type="button"
                    aria-label="Scoate atașamentul"
                    onClick={() => setPendingAttachment(null)}
                    className="hover:opacity-75"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              <form onSubmit={handleSend} className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsAttachOpen((v) => !v)}
                  title="Partajează tablă, track, partitură sau document"
                  className={cn(
                    'w-10 h-10 rounded-full border flex items-center justify-center shrink-0 transition-colors',
                    isAttachOpen
                      ? 'bg-[#354659] border-[#354659] text-[#FAF9F6]'
                      : 'bg-[#FAF9F6] border-[#DFDDD5] text-[#354659] hover:border-[#1F1F1D]'
                  )}
                >
                  <Paperclip className="w-4 h-4" />
                </button>
                <input aria-label="Scrie un mesaj echipei"
                  type="text"
                  value={draftText}
                  onChange={(e) => setDraftText(e.target.value)}
                  placeholder="Scrie un mesaj echipei..."
                  className="flex-1 h-10 px-4 rounded-full bg-[#FAF9F6] border border-[#DFDDD5] text-[13.5px] text-[#1A1A18] placeholder:text-[#6C6961] focus:outline-none focus:border-[#354659]"
                />
                <button
                  type="submit"
                  aria-label="Adaugă mesajul"
                  className="w-10 h-10 rounded-full bg-[#1F1F1D] hover:bg-[#354659] text-[#FAF9F6] flex items-center justify-center shrink-0 transition-colors"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </div>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center text-[#706E67] text-[14px]">
            Selectează o conversație.
          </div>
        )}
      </div>
      </div>
    </div>
  )
}
