/** `intrare` is where a program is entered: it leads to the other views */
export type ProgramView = 'intrare' | 'fir' | 'tabla' | 'live'
export type MoreSection = 'partituri' | 'audio' | 'documente' | 'click' | 'setari'

export const HOME_HREF = '/acasa'
export const SONGS_HREF = '/piese'
export const CHORDS_HREF = '/acorduri'
export const TOOLS_HREF = '/instrumente'
export const MAP_HREF = '/harta'

function withParams(path: string, params: Record<string, string | undefined>): string {
  const query = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) if (value) query.set(key, value)
  const text = query.toString()
  return text ? `${path}?${text}` : path
}

export const programHref = (id: string, view?: ProgramView): string =>
  withParams('/program', { id, view })

export const songHref = (id: string, view?: 'tabla'): string => withParams('/piesa', { id, view })

export const chordsHref = (songId?: string): string => withParams(CHORDS_HREF, { id: songId })

export const moreHref = (section?: MoreSection): string =>
  withParams('/mai-multe', { sectiune: section })
