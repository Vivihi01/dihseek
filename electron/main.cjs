const {
  app,
  BrowserWindow,
  Menu,
  desktopCapturer,
  ipcMain,
  protocol,
  screen,
  session,
  shell,
} = require('electron')
const fs = require('node:fs/promises')
const path = require('node:path')
const { autoUpdater } = require('electron-updater')

const APP_ORIGIN = 'app://dihseek'
const DIST_DIR = path.join(__dirname, '..', 'dist')
const RELEASES_PAGE = 'https://github.com/Vivihi01/dihseek/releases'

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.map': 'application/json; charset=utf-8',
}

protocol.registerSchemesAsPrivileged([
  {
    scheme: 'app',
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      corsEnabled: true,
      stream: true,
    },
  },
])

let mainWindow = null
let updateStatus = { state: 'idle' }
let updaterReady = false

function sendUpdateStatus(patch) {
  updateStatus = { ...updateStatus, ...patch }
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('dihseek:update-status', updateStatus)
  }
}

function normalizeReleaseNotes(releaseNotes) {
  const raw = Array.isArray(releaseNotes)
    ? releaseNotes.map((entry) => entry?.note ?? '').join('\n')
    : releaseNotes
  if (typeof raw !== 'string') return []
  let text = raw
  if (/<[a-z][\s\S]*>/i.test(text)) {
    text = text
      .replace(/<li[^>]*>/gi, '\n- ')
      .replace(/<\/(p|div|h[1-6]|ul|ol|li|blockquote)>/gi, '\n')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<[^>]+>/g, '')
      .replace(/&nbsp;/gi, ' ')
      .replace(/&amp;/gi, '&')
      .replace(/&lt;/gi, '<')
      .replace(/&gt;/gi, '>')
      .replace(/&quot;/gi, '"')
      .replace(/&#0*39;|&#x27;/gi, "'")
  }
  return text
    .split(/\r?\n/)
    .map((line) => line.replace(/^[-*#\s]+/, '').trim())
    .filter(Boolean)
    .slice(0, 10)
}

function updateReleaseUrl(version) {
  return version ? `${RELEASES_PAGE}/tag/v${version}` : RELEASES_PAGE
}

function setupUpdater() {
  if (process.env.PORTABLE_EXECUTABLE_DIR) {
    sendUpdateStatus({
      state: 'disabled',
      portable: true,
      message: 'Portable builds are updated by downloading the newest installer.',
    })
    return
  }
  if (!app.isPackaged) {
    sendUpdateStatus({
      state: 'disabled',
      message: 'Updates are checked in installed builds.',
    })
    return
  }

  updaterReady = true
  autoUpdater.autoDownload = false
  autoUpdater.autoInstallOnAppQuit = true
  autoUpdater.allowPrerelease = false

  autoUpdater.on('checking-for-update', () => {
    sendUpdateStatus({ state: 'checking' })
  })
  autoUpdater.on('update-available', (info) => {
    sendUpdateStatus({
      state: 'update-available',
      version: info.version,
      releaseName: info.releaseName || 'DihSeek update',
      releaseNotes: normalizeReleaseNotes(info.releaseNotes),
      releaseUrl: updateReleaseUrl(info.version),
      message: undefined,
    })
  })
  autoUpdater.on('update-not-available', () => {
    sendUpdateStatus({ state: 'update-not-available' })
  })
  autoUpdater.on('download-progress', (progress) => {
    sendUpdateStatus({
      state: 'downloading',
      percent: Math.max(0, Math.min(100, Math.round(progress.percent || 0))),
    })
  })
  autoUpdater.on('update-downloaded', (info) => {
    sendUpdateStatus({
      state: 'update-downloaded',
      version: info.version,
      percent: 100,
      releaseUrl: updateReleaseUrl(info.version),
    })
  })
  autoUpdater.on('error', (error) => {
    sendUpdateStatus({
      state: 'error',
      message: error?.message || 'The update could not be downloaded.',
    })
  })
}

ipcMain.handle('dihseek:update-check', async () => {
  if (!updaterReady) {
    sendUpdateStatus(updateStatus)
    return
  }
  sendUpdateStatus({ state: 'checking' })
  try {
    await autoUpdater.checkForUpdates()
  } catch (error) {
    sendUpdateStatus({
      state: 'error',
      message: error?.message || 'Could not check for updates.',
    })
  }
})

ipcMain.handle('dihseek:update-download', async () => {
  if (!updaterReady) return
  try {
    await autoUpdater.downloadUpdate()
  } catch (error) {
    sendUpdateStatus({
      state: 'error',
      message: error?.message || 'The update could not be downloaded.',
    })
  }
})

ipcMain.handle('dihseek:update-install', () => {
  if (!updaterReady) return
  autoUpdater.quitAndInstall(false, true)
})

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 860,
    minWidth: 900,
    minHeight: 620,
    show: false,
    backgroundColor: '#000000',
    titleBarStyle: 'hidden',
    titleBarOverlay: {
      color: '#080808',
      symbolColor: '#cfcfcf',
      height: 30,
    },
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
    },
  })

  mainWindow.once('ready-to-show', () => mainWindow.show())
  mainWindow.loadURL(`${APP_ORIGIN}/index.html`)

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) void shell.openExternal(url)
    return { action: 'deny' }
  })

  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (url.startsWith(`${APP_ORIGIN}/`)) return
    event.preventDefault()
    if (/^https?:\/\//i.test(url)) void shell.openExternal(url)
  })

  mainWindow.on('closed', () => {
    mainWindow = null
  })
}

app.whenReady().then(() => {
  app.setAppUserModelId('app.dihseek.client')
  Menu.setApplicationMenu(null)

  protocol.handle('app', async (request) => {
    const { pathname } = new URL(request.url)
    const relative = decodeURIComponent(pathname).replace(/^\/+/, '') || 'index.html'
    const target = path.normalize(path.join(DIST_DIR, relative))

    if (target !== DIST_DIR && !target.startsWith(DIST_DIR + path.sep)) {
      return new Response('Not found', { status: 404 })
    }

    try {
      const data = await fs.readFile(target)
      const type = MIME_TYPES[path.extname(target).toLowerCase()] || 'application/octet-stream'
      return new Response(data, { headers: { 'content-type': type } })
    } catch {
      return new Response('Not found', { status: 404 })
    }
  })

  const allowed = new Set(['media', 'display-capture', 'fullscreen', 'clipboard-sanitized-write'])
  session.defaultSession.setPermissionRequestHandler((_webContents, permission, callback) => {
    callback(allowed.has(permission))
  })
  session.defaultSession.setPermissionCheckHandler((_webContents, permission) => {
    return allowed.has(permission)
  })

  /*
   * getDisplayMedia has no built-in picker in Electron. Without a handler the
   * desktop app rejects every screen-share request. Share the primary display
   * by default so the voice room behaves like the browser build.
   */
  session.defaultSession.setDisplayMediaRequestHandler(async (_request, callback) => {
    try {
      const sources = await desktopCapturer.getSources({
        types: ['screen'],
        thumbnailSize: { width: 0, height: 0 },
        fetchWindowIcons: false,
      })
      if (!sources.length) {
        callback(null)
        return
      }
      const primaryId = String(screen.getPrimaryDisplay().id)
      const source =
        sources.find((entry) => entry.display_id === primaryId) ?? sources[0]
      callback({ video: source })
    } catch {
      callback(null)
    }
  })

  createWindow()
  setupUpdater()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
