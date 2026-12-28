'use client'

import { useSearchParams } from 'next/navigation'
import { SongsScreen } from './SongsScreen'

/** One song at its own address. Until the song sheet exists, it is the list with that song open. */
export function SongScreen() {
  const id = useSearchParams().get('id')
  return <SongsScreen key={id} songId={id} />
}
