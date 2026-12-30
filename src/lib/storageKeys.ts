/** Shared with the inline script in the root layout, which cannot import a store. */
export const AUTH_STORAGE_KEY = 'setlist-auth-store-v1'
export const WORKSPACE_STORAGE_KEY = 'setlist-workspace-v1'

export const PROGRAMS_KEY = 'setlist-programs-v1'
export const LIBRARY_KEY = 'setlist-library-v3'
export const BOARD_WIDGET_KEY = 'setlist-board-widget-v1'
export const PREFS_KEY = 'setlist-prefs-v1'
export const CANVAS_KEY = 'setlist-canvas-v3'
export const HUB_KEY = 'setlist-hub-store-v1'
export const CLICK_KEY = 'setlist-click-store-v1'
export const MAP_KEY = 'setlist-map-v1'
/** In sessionStorage: each tab has its own unsaved work */
export const STUDIO_DRAFTS_KEY = 'setlist-studio-drafts-v1'
/** In sessionStorage, for each program: where Live is, for a reload during the service */
export const LIVE_PLACE_KEY = 'setlist-live-place-v1'
/** Written while a copy is being restored, to tell the other windows; removed at the end */
export const RESTORING_KEY = 'setlist-restoring'
/** In sessionStorage: a copy was restored just before this page loaded */
export const RESTORED_KEY = 'setlist-just-restored'

/** Read once by the migration, then kept as they were */
export const OLD_LIBRARY_KEY = 'setlist-library-storage-v2'
export const OLD_ORDER_KEY = 'setlist-board-order-v1'
