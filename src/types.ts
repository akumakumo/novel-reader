export interface Chapter {
  index: number
  title: string
  content: string
  htmlContent?: string  // EPUB: 嵌入了 base64 图片的原始 HTML
}

export interface Book {
  id: string
  filePath: string
  title: string
  author: string
  coverUrl: string | null
  format: 'txt' | 'epub'
  chapters: Chapter[]
  progress: ReadingProgress
  bookmarks: Bookmark[]
  addedAt: number
  lastReadAt: number
}

export interface ReadingProgress {
  chapterIndex: number
  scrollOffset: number  // scroll position within chapter (px)
}

export interface Bookmark {
  id: string
  chapterIndex: number
  scrollOffset: number
  text: string  // first few words at bookmark position
  createdAt: number
}

export type PageMode = 'scroll' | 'single' | 'double'

export interface ReadingSettings {
  fontSize: number       // 14-28
  theme: 'light' | 'sepia' | 'dark'
  pageMode: PageMode
  sidebarOpen: boolean
}

export interface PagePosition {
  chapterIndex: number
  pageIndex: number     // 当前章节内的页码（0-based）
}

export interface ElectronAPI {
  storeGet: (key: string) => Promise<any>
  storeSet: (key: string, value: any) => Promise<void>
  storeDelete: (key: string) => Promise<void>
  storeAll: () => Promise<Record<string, any>>
  openFile: (filters: { name: string; extensions: string[] }[]) => Promise<string | null>
  readText: (filePath: string) => Promise<string>
  readBase64: (filePath: string) => Promise<string | null>
  getFileInfo: (filePath: string) => Promise<{ name: string; size: number; mtime: number } | null>
  toggleFullscreen: () => Promise<void>
}

declare global {
  interface Window {
    electronAPI: ElectronAPI
  }
}
