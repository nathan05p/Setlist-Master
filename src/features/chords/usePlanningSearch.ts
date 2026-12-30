import { useEffect, useState } from 'react'
import { checkPcoStatus, searchPcoSongs, type PcoCatalogSong } from '@/lib/pcoApi'

interface PlanningSearch {
  /** False until it is known that Planning Center can be reached from here */
  isConnected: boolean
  isSearching: boolean
  /** Null before the first answer */
  found: PcoCatalogSong[] | null
  hasFailed: boolean
}

/** The songs of the church's Planning Center that match, a moment after the last letter. */
export function usePlanningSearch(query: string): PlanningSearch {
  const [isConnected, setIsConnected] = useState(false)
  const [state, setState] = useState<Omit<PlanningSearch, 'isConnected'>>({
    isSearching: false,
    found: null,
    hasFailed: false,
  })
  const wanted = query.trim()

  useEffect(() => {
    let isGone = false
    checkPcoStatus()
      .then((status) => !isGone && setIsConnected(status.configured))
      // Without a network, only the songs from here are searched
      .catch(() => {})
    return () => {
      isGone = true
    }
  }, [])

  useEffect(() => {
    if (!isConnected || wanted.length < 2) {
      setState({ isSearching: false, found: null, hasFailed: false })
      return
    }
    let isOld = false
    setState((s) => ({ ...s, isSearching: true, hasFailed: false }))
    const timer = setTimeout(() => {
      searchPcoSongs(wanted)
        .then(({ songs }) => !isOld && setState({ isSearching: false, found: songs, hasFailed: false }))
        .catch(() => !isOld && setState({ isSearching: false, found: null, hasFailed: true }))
    }, 300)
    return () => {
      isOld = true
      clearTimeout(timer)
    }
  }, [isConnected, wanted])

  return { isConnected, ...state }
}
