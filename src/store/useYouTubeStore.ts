import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { YouTubeVideo } from '@/lib/youtube'

export type YouTubeViewMode = 'expanded' | 'pip' | 'mini'

const MAX_RECENT_VIDEOS = 15

interface YouTubeState {
  isOpen: boolean
  viewMode: YouTubeViewMode
  activeVideo: YouTubeVideo | null
  isLooping: boolean
  searchQuery: string
  recentVideos: YouTubeVideo[]
  linkedBySong: Record<string, YouTubeVideo>
  customApiKey: string
  position: { x: number; y: number } | null

  openPlayer: (mode?: YouTubeViewMode) => void
  closePlayer: () => void
  togglePlayer: () => void
  setViewMode: (mode: YouTubeViewMode) => void
  playVideo: (video: YouTubeVideo, options?: { viewMode?: YouTubeViewMode }) => void
  updateActiveVideoMeta: (videoId: string, partial: Partial<YouTubeVideo>) => void
  stopVideo: () => void
  toggleLoop: () => void
  setSearchQuery: (query: string) => void
  linkVideoToSong: (songId: string, video: YouTubeVideo) => void
  unlinkSongVideo: (songId: string) => void
  removeRecent: (videoId: string) => void
  clearRecents: () => void
  setCustomApiKey: (key: string) => void
  setPosition: (pos: { x: number; y: number } | null) => void
}

export const useYouTubeStore = create<YouTubeState>()(
  persist(
    (set, get) => ({
      isOpen: false,
      viewMode: 'expanded',
      activeVideo: null,
      isLooping: false,
      searchQuery: '',
      recentVideos: [],
      linkedBySong: {},
      customApiKey: '',
      position: null,

      openPlayer: (mode) =>
        set((state) => ({
          isOpen: true,
          viewMode: mode || state.viewMode,
        })),

      closePlayer: () =>
        set({
          isOpen: false,
          activeVideo: null,
        }),

      togglePlayer: () => {
        const { isOpen } = get()
        if (isOpen) {
          set({ isOpen: false })
        } else {
          set({ isOpen: true, viewMode: 'expanded' })
        }
      },

      setViewMode: (viewMode) => set({ viewMode }),

      playVideo: (video, options) =>
        set((state) => {
          const deduped = [
            video,
            ...state.recentVideos.filter((v) => v.videoId !== video.videoId),
          ].slice(0, MAX_RECENT_VIDEOS)
          return {
            isOpen: true,
            activeVideo: video,
            recentVideos: deduped,
            viewMode: options?.viewMode || state.viewMode,
          }
        }),

      updateActiveVideoMeta: (videoId, partial) =>
        set((state) => {
          const activeVideo =
            state.activeVideo && state.activeVideo.videoId === videoId
              ? { ...state.activeVideo, ...partial }
              : state.activeVideo
          const recentVideos = state.recentVideos.map((v) =>
            v.videoId === videoId ? { ...v, ...partial } : v
          )
          const linkedBySong: Record<string, YouTubeVideo> = {}
          for (const [songId, v] of Object.entries(state.linkedBySong)) {
            linkedBySong[songId] = v.videoId === videoId ? { ...v, ...partial } : v
          }
          return { activeVideo, recentVideos, linkedBySong }
        }),

      stopVideo: () => set({ activeVideo: null }),

      toggleLoop: () => set((state) => ({ isLooping: !state.isLooping })),

      setSearchQuery: (searchQuery) => set({ searchQuery }),

      linkVideoToSong: (songId, video) =>
        set((state) => ({
          linkedBySong: {
            ...state.linkedBySong,
            [songId]: video,
          },
        })),

      unlinkSongVideo: (songId) =>
        set((state) => {
          const next = { ...state.linkedBySong }
          delete next[songId]
          return { linkedBySong: next }
        }),

      removeRecent: (videoId) =>
        set((state) => ({
          recentVideos: state.recentVideos.filter((v) => v.videoId !== videoId),
        })),

      clearRecents: () => set({ recentVideos: [] }),

      setCustomApiKey: (customApiKey) => set({ customApiKey }),

      setPosition: (position) => set({ position }),
    }),
    {
      name: 'setlistmaster-youtube-v1',
      partialize: (state) => ({
        recentVideos: state.recentVideos,
        linkedBySong: state.linkedBySong,
        customApiKey: state.customApiKey,
        isLooping: state.isLooping,
        position: state.position,
      }),
    }
  )
)
