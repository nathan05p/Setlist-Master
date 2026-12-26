const {
  app,
  BrowserWindow,
  Menu,
  Tray,
  ipcMain,
  nativeImage,
  session,
  shell,
  dialog,
} = require('electron')
const fs = require('fs')
const path = require('path')
const { pathToFileURL } = require('url')

const DEFAULT_SERVER_URL = 'https://setlist-master.nathan-popa16.workers.dev'
const APP_ID = 'app.setlistmaster.desktop'
const WINDOW_TITLE = 'SetlistMaster — Studio pentru Muzicieni'
const ICON_PATH = path.join(
  __dirname,
  'assets',
  process.platform === 'win32' ? 'icon.ico' : 'icon.png'
)

let mainWindow = null
let promptWindow = null
let tray = null
let isQuitting = false

const gotSingleInstanceLock = app.requestSingleInstanceLock()
if (!gotSingleInstanceLock) {
  app.quit()
}

function getConfigPath() {
  return path.join(app.getPath('userData'), 'config.json')
}

function getWindowStatePath() {
  return path.join(app.getPath('userData'), 'window-state.json')
}

function readJsonFile(filePath, fallback) {
  try {
    if (fs.existsSync(filePath)) {
      return JSON.parse(fs.readFileSync(filePath, 'utf8'))
    }
  } catch {
    // Ignore corrupted config and fall back to defaults
  }
  return fallback
}

function writeJsonFile(filePath, data) {
  try {
    fs.mkdirSync(path.dirname(filePath), { recursive: true })
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8')
  } catch {
    // Non-fatal
  }
}

function validateHttpUrl(rawUrl) {
  if (typeof rawUrl !== 'string') return null
  const trimmed = rawUrl.trim()
  if (!trimmed) return null
  try {
    const parsed = new URL(trimmed)
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null
    }
    return parsed.origin + parsed.pathname.replace(/\/+$/, '') + parsed.search
  } catch {
    return null
  }
}

function getActiveServerUrl() {
  const envUrl = validateHttpUrl(process.env.SETLIST_MASTER_URL)
  if (envUrl) return envUrl
  const cfg = readJsonFile(getConfigPath(), {})
  const saved = validateHttpUrl(cfg.serverUrl)
  return saved || DEFAULT_SERVER_URL
}

function saveServerUrl(url) {
  const valid = validateHttpUrl(url)
  if (!valid) {
    throw new Error('URL invalid. Folosește o adresă http:// sau https://.')
  }
  const cfg = readJsonFile(getConfigPath(), {})
  writeJsonFile(getConfigPath(), { ...cfg, serverUrl: valid })
  return valid
}

function resetServerUrl() {
  const cfg = readJsonFile(getConfigPath(), {})
  delete cfg.serverUrl
  writeJsonFile(getConfigPath(), cfg)
  return DEFAULT_SERVER_URL
}

function getAppOrigin() {
  try {
    return new URL(getActiveServerUrl()).origin
  } catch {
    return new URL(DEFAULT_SERVER_URL).origin
  }
}

function isAllowedInAppUrl(targetUrl) {
  try {
    const parsed = new URL(targetUrl)
    if (parsed.protocol === 'file:') return true
    if (parsed.origin === getAppOrigin()) return true
    // Allow embedded YouTube frames if navigated directly inside a frame
    const host = parsed.hostname.toLowerCase()
    if (
      host === 'www.youtube-nocookie.com' ||
      host === 'youtube-nocookie.com' ||
      host === 'www.youtube.com' ||
      host === 'youtube.com'
    ) {
      return parsed.pathname.startsWith('/embed/')
    }
  } catch {
    return false
  }
  return false
}

function isSafeExternalUrl(targetUrl) {
  try {
    const { protocol } = new URL(targetUrl)
    return protocol === 'https:' || protocol === 'http:' || protocol === 'mailto:'
  } catch {
    return false
  }
}

function loadWindowState() {
  const state = readJsonFile(getWindowStatePath(), {})
  return {
    width: typeof state.width === 'number' && state.width >= 900 ? state.width : 1360,
    height: typeof state.height === 'number' && state.height >= 640 ? state.height : 840,
    x: typeof state.x === 'number' ? state.x : undefined,
    y: typeof state.y === 'number' ? state.y : undefined,
    isMaximized: Boolean(state.isMaximized),
  }
}

function saveWindowState() {
  if (!mainWindow || mainWindow.isDestroyed()) return
  const isMaximized = mainWindow.isMaximized()
  const bounds = isMaximized ? readJsonFile(getWindowStatePath(), {}) : mainWindow.getBounds()
  writeJsonFile(getWindowStatePath(), {
    width: bounds.width || 1360,
    height: bounds.height || 840,
    x: bounds.x,
    y: bounds.y,
    isMaximized,
  })
}

function loadOfflinePage(reasonText) {
  if (!mainWindow || mainWindow.isDestroyed()) return
  const offlineUrl = pathToFileURL(path.join(__dirname, 'offline.html'))
  offlineUrl.searchParams.set('url', getActiveServerUrl())
  if (reasonText) {
    offlineUrl.searchParams.set('reason', reasonText)
  }
  mainWindow.loadURL(offlineUrl.toString())
}

function loadAppUrl(targetUrl) {
  if (!mainWindow || mainWindow.isDestroyed()) return
  const url = targetUrl || getActiveServerUrl()
  mainWindow.loadURL(url).catch((err) => {
    loadOfflinePage(err && err.message ? err.message : 'Conexiune indisponibilă')
  })
}

function openServerPrompt() {
  if (promptWindow && !promptWindow.isDestroyed()) {
    promptWindow.focus()
    return
  }

  promptWindow = new BrowserWindow({
    width: 460,
    height: 290,
    resizable: false,
    minimizable: false,
    maximizable: false,
    parent: mainWindow || undefined,
    modal: Boolean(mainWindow),
    title: 'Server SetlistMaster',
    backgroundColor: '#F5F4F0',
    icon: ICON_PATH,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  })

  promptWindow.loadFile(path.join(__dirname, 'server-prompt.html'))
  promptWindow.on('closed', () => {
    promptWindow = null
  })
}

function buildAppMenu() {
  const template = [
    {
      label: 'Fișier',
      submenu: [
        {
          label: 'Reîncarcă aplicația',
          accelerator: 'CmdOrCtrl+R',
          click: () => {
            if (mainWindow) loadAppUrl()
          },
        },
        {
          label: 'Reîncarcă forțat (fără cache)',
          accelerator: 'CmdOrCtrl+Shift+R',
          click: () => {
            if (mainWindow) mainWindow.webContents.reloadIgnoringCache()
          },
        },
        { type: 'separator' },
        {
          label: 'Schimbă URL server...',
          click: () => openServerPrompt(),
        },
        {
          label: 'Deschide în browser',
          click: () => {
            const url = getActiveServerUrl()
            if (isSafeExternalUrl(url)) shell.openExternal(url)
          },
        },
        { type: 'separator' },
        {
          label: 'Golește cache-ul local',
          click: async () => {
            const res = await dialog.showMessageBox(mainWindow, {
              type: 'question',
              buttons: ['Anulează', 'Golește cache'],
              defaultId: 1,
              cancelId: 0,
              title: 'Golește cache',
              message: 'Vrei să golești cache-ul de rețea al aplicației desktop?',
              detail: 'Datele salvate în contul tău online nu vor fi șterse.',
            })
            if (res.response === 1) {
              await session.defaultSession.clearCache()
              if (mainWindow) loadAppUrl()
            }
          },
        },
        { type: 'separator' },
        {
          label: 'Ieșire',
          accelerator: 'Alt+F4',
          click: () => {
            isQuitting = true
            app.quit()
          },
        },
      ],
    },
    {
      label: 'Editare',
      submenu: [
        { role: 'undo', label: 'Anulează' },
        { role: 'redo', label: 'Refă' },
        { type: 'separator' },
        { role: 'cut', label: 'Taie' },
        { role: 'copy', label: 'Copiază' },
        { role: 'paste', label: 'Lipește' },
        { role: 'selectAll', label: 'Selectează tot' },
      ],
    },
    {
      label: 'Vizualizare',
      submenu: [
        {
          label: 'Mod Ecran Complet / Scenă',
          accelerator: 'F11',
          click: () => {
            if (mainWindow) mainWindow.setFullScreen(!mainWindow.isFullScreen())
          },
        },
        { type: 'separator' },
        { role: 'zoomIn', label: 'Mărește' },
        { role: 'zoomOut', label: 'Micșorează' },
        { role: 'resetZoom', label: 'Reset zoom (100%)' },
        { type: 'separator' },
        {
          label: 'Unelte Dezvoltator (DevTools)',
          accelerator: 'CmdOrCtrl+Shift+I',
          click: () => {
            if (mainWindow) mainWindow.webContents.toggleDevTools()
          },
        },
      ],
    },
    {
      label: 'Fereastră',
      submenu: [
        { role: 'minimize', label: 'Minimizează' },
        { role: 'close', label: 'Ascunde / Închide fereastra' },
      ],
    },
    {
      label: 'Ajutor',
      submenu: [
        {
          label: 'Despre SetlistMaster Desktop',
          click: () => {
            dialog.showMessageBox(mainWindow, {
              type: 'info',
              title: 'Despre SetlistMaster',
              message: `SetlistMaster Desktop v${app.getVersion()}`,
              detail: `Server activ: ${getActiveServerUrl()}\nElectron ${process.versions.electron} · Chromium ${process.versions.chrome}`,
              buttons: ['OK'],
            })
          },
        },
        {
          label: 'Repository GitHub',
          click: () => shell.openExternal('https://github.com/nathan05p/Setlist-Master'),
        },
      ],
    },
  ]

  Menu.setApplicationMenu(Menu.buildFromTemplate(template))
}

function setupTray() {
  try {
    const icon = nativeImage.createFromPath(ICON_PATH)
    if (icon.isEmpty()) return
    tray = new Tray(icon)
    tray.setToolTip('SetlistMaster')
    const menu = Menu.buildFromTemplate([
      {
        label: 'Afișează SetlistMaster',
        click: () => {
          if (mainWindow) {
            mainWindow.show()
            mainWindow.focus()
          } else {
            createMainWindow()
          }
        },
      },
      {
        label: 'Reîncarcă',
        click: () => {
          if (mainWindow) {
            mainWindow.show()
            loadAppUrl()
          }
        },
      },
      { type: 'separator' },
      {
        label: 'Ieșire',
        click: () => {
          isQuitting = true
          app.quit()
        },
      },
    ])
    tray.setContextMenu(menu)
    tray.on('double-click', () => {
      if (mainWindow) {
        mainWindow.show()
        mainWindow.focus()
      }
    })
  } catch {
    // Tray is optional
  }
}

function configurePermissionsAndHeaders() {
  const defaultSession = session.defaultSession

  // Allow microphone (Audio Studio), fullscreen (YouTube/Live), and clipboard for app origin
  defaultSession.setPermissionRequestHandler((webContents, permission, callback, details) => {
    const requestingUrl = details.requestingUrl || webContents.getURL() || ''
    const allowedPerms = new Set(['media', 'fullscreen', 'clipboard-sanitized-write', 'clipboard-read'])

    if (!allowedPerms.has(permission)) {
      callback(false)
      return
    }

    if (requestingUrl.startsWith(getAppOrigin())) {
      callback(true)
      return
    }

    if (
      permission === 'fullscreen' &&
      (requestingUrl.startsWith('https://www.youtube-nocookie.com') ||
        requestingUrl.startsWith('https://www.youtube.com'))
    ) {
      callback(true)
      return
    }

    callback(false)
  })

  // Ensure YouTube embeds always receive a valid Referer (avoids YouTube Error 153 inside Electron)
  defaultSession.webRequest.onBeforeSendHeaders(
    { urls: ['https://www.youtube-nocookie.com/*', 'https://www.youtube.com/embed/*'] },
    (details, callback) => {
      const headers = { ...details.requestHeaders }
      if (!headers.Referer && !headers.referer) {
        headers.Referer = `${getAppOrigin()}/`
      }
      callback({ requestHeaders: headers })
    }
  )
}

function createMainWindow() {
  const state = loadWindowState()

  mainWindow = new BrowserWindow({
    width: state.width,
    height: state.height,
    x: state.x,
    y: state.y,
    minWidth: 800,
    minHeight: 560,
    title: WINDOW_TITLE,
    backgroundColor: '#1F1F1D',
    icon: ICON_PATH,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  })

  if (state.isMaximized) {
    mainWindow.maximize()
  }

  mainWindow.once('ready-to-show', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.show()
    }
  })

  // Open external links in the user's default browser
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (isAllowedInAppUrl(url)) {
      return { action: 'allow' }
    }
    if (isSafeExternalUrl(url)) {
      shell.openExternal(url)
    }
    return { action: 'deny' }
  })

  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (!isAllowedInAppUrl(url)) {
      event.preventDefault()
      if (isSafeExternalUrl(url)) {
        shell.openExternal(url)
      }
    }
  })

  mainWindow.webContents.on(
    'did-fail-load',
    (_event, errorCode, errorDescription, validatedURL, isMainFrame) => {
      // Ignore canceled navigations (-3) and subframes
      if (!isMainFrame || errorCode === -3) return
      if (validatedURL && validatedURL.startsWith('file://')) return
      loadOfflinePage(`${errorDescription || 'Nu s-a putut încărca pagina'} (${errorCode})`)
    }
  )

  mainWindow.on('resize', saveWindowState)
  mainWindow.on('move', saveWindowState)
  mainWindow.on('close', () => {
    saveWindowState()
  })
  mainWindow.on('closed', () => {
    mainWindow = null
  })

  loadAppUrl()
}

// IPC handlers for offline & server settings pages
ipcMain.handle('desktop:get-server-url', () => getActiveServerUrl())
ipcMain.handle('desktop:get-default-server-url', () => DEFAULT_SERVER_URL)
ipcMain.handle('desktop:set-server-url', (_event, url) => {
  const saved = saveServerUrl(url)
  if (mainWindow) loadAppUrl(saved)
  return saved
})
ipcMain.handle('desktop:reset-server-url', () => {
  const url = resetServerUrl()
  if (mainWindow) loadAppUrl(url)
  return url
})
ipcMain.handle('desktop:retry-connection', () => {
  if (mainWindow) loadAppUrl()
  return true
})
ipcMain.handle('desktop:open-external', (_event, url) => {
  if (isSafeExternalUrl(url)) {
    return shell.openExternal(url)
  }
  return false
})
ipcMain.handle('desktop:toggle-fullscreen', () => {
  if (mainWindow) {
    const next = !mainWindow.isFullScreen()
    mainWindow.setFullScreen(next)
    return next
  }
  return false
})
ipcMain.on('desktop:close-prompt', () => {
  if (promptWindow && !promptWindow.isDestroyed()) {
    promptWindow.close()
  }
})
ipcMain.handle('desktop:get-app-info', () => ({
  version: app.getVersion(),
  serverUrl: getActiveServerUrl(),
  defaultServerUrl: DEFAULT_SERVER_URL,
  platform: process.platform,
  electron: process.versions.electron,
}))

app.on('second-instance', () => {
  if (mainWindow) {
    if (mainWindow.isMinimized()) mainWindow.restore()
    mainWindow.show()
    mainWindow.focus()
  }
})

app.whenReady().then(() => {
  if (process.platform === 'win32') {
    app.setAppUserModelId(APP_ID)
  }
  configurePermissionsAndHeaders()
  buildAppMenu()
  createMainWindow()
  setupTray()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow()
    }
  })
})

app.on('before-quit', () => {
  isQuitting = true
  saveWindowState()
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin' || isQuitting) {
    app.quit()
  }
})
