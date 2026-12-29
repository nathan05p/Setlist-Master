import dynamic from 'next/dynamic'

/**
 * Loaded from this one place. With an import of its own, Live of the board could need a file the board
 * had not brought, and opening it without a network lost the app.
 */
export const CanvasBoard = dynamic(() => import('./CanvasBoard'), { ssr: false })
