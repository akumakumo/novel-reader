import { app, BrowserWindow, ipcMain, dialog } from 'electron'
import path from 'node:path'
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

let store: Record<string, any> = {}
const storePath = path.join(app.getPath('userData'), 'reader-data.json')

const loadStore = () => {
  try {
    if (fs.existsSync(storePath)) {
      store = JSON.parse(fs.readFileSync(storePath, 'utf-8'))
    }
  } catch { store = {} }
}

const saveStore = () => {
  try {
    fs.mkdirSync(path.dirname(storePath), { recursive: true })
    fs.writeFileSync(storePath, JSON.stringify(store, null, 2))
  } catch { /* ignore */ }
}

let mainWindow: BrowserWindow | null = null

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 800,
    minHeight: 600,
    title: '小说阅读器',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
    titleBarStyle: 'default',
    backgroundColor: '#1a1a2e',
  })

  if (process.env.VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL)
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'))
  }
}

app.whenReady().then(() => {
  loadStore()
  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})

// --- IPC Handlers ---

// Store
ipcMain.handle('store:get', (_e, key: string) => {
  return store[key]
})

ipcMain.handle('store:set', (_e, key: string, value: any) => {
  store[key] = value
  saveStore()
})

ipcMain.handle('store:delete', (_e, key: string) => {
  delete store[key]
  saveStore()
})

ipcMain.handle('store:all', () => {
  return { ...store }
})

// File dialog
ipcMain.handle('dialog:openFile', async (_e, options: { filters: { name: string; extensions: string[] }[] }) => {
  if (!mainWindow) return null
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openFile'],
    filters: options.filters,
  })
  if (result.canceled || result.filePaths.length === 0) return null
  return result.filePaths[0]
})

// Read file as text
ipcMain.handle('file:readText', async (_e, filePath: string) => {
  try {
    const buf = fs.readFileSync(filePath)
    // Try UTF-8 first, then GBK
    let text: string
    try {
      text = new TextDecoder('utf-8', { fatal: true }).decode(buf)
    } catch {
      // GBK decoding - try with iconv-lite or fallback to TextDecoder
      text = new TextDecoder('gbk').decode(buf)
    }
    return text
  } catch (err: any) {
    throw new Error(`读取文件失败: ${err.message}`)
  }
})

// Read file as base64 (for EPUB cover images)
ipcMain.handle('file:readBase64', async (_e, filePath: string) => {
  try {
    const buf = fs.readFileSync(filePath)
    return buf.toString('base64')
  } catch {
    return null
  }
})

// Get file info
ipcMain.handle('file:info', async (_e, filePath: string) => {
  try {
    const stat = fs.statSync(filePath)
    return {
      name: path.basename(filePath, path.extname(filePath)),
      size: stat.size,
      mtime: stat.mtimeMs,
    }
  } catch {
    return null
  }
})

// Toggle fullscreen
ipcMain.handle('window:toggleFullscreen', () => {
  if (mainWindow) {
    mainWindow.setFullScreen(!mainWindow.isFullScreen())
  }
})
