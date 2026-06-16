import { useState, useEffect, useRef, useCallback, useMemo } from 'react'
import { motion } from 'framer-motion'
import { ArrowLeft, List, BookmarkPlus, Settings, ChevronLeft, ChevronRight } from 'lucide-react'
import type { Book, ReadingSettings, Bookmark } from '../types'
import { updateBookProgress, addBookmark, removeBookmark, saveSettings } from '../lib/store'
import ReaderSettings from './ReaderSettings'
import Sidebar from './Sidebar'

interface Props {
  book: Book
  settings: ReadingSettings
  onSettingsChange: (s: ReadingSettings) => void
  onClose: () => void
  onBookUpdate: (b: Book) => void
}

/* ====== 混合内容块类型 ====== */
type ContentBlock = { type: 'text'; value: string } | { type: 'html'; value: string }

function parseHtmlToBlocks(html: string): ContentBlock[] {
  const blocks: ContentBlock[] = []
  const container = document.createElement('div')
  container.innerHTML = html

  function pushText(el: HTMLElement) {
    const text = el.textContent?.trim()
    if (text) blocks.push({ type: 'text', value: text })
  }

  function processNode(node: ChildNode) {
    if (node.nodeType === Node.TEXT_NODE) {
      const text = node.textContent?.trim()
      if (text) blocks.push({ type: 'text', value: text })
      return
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return

    const el = node as HTMLElement
    const tag = el.tagName.toLowerCase()

    if (tag === 'img' || tag === 'svg' || tag === 'figure') {
      blocks.push({ type: 'html', value: el.outerHTML })
      return
    }
    if (tag === 'br' || tag === 'hr') return

    // 检查子元素中是否有图片
    const imgs = el.querySelectorAll('img, svg, figure')
    if (imgs.length > 0) {
      for (const child of Array.from(el.childNodes)) {
        if (child.nodeType === Node.TEXT_NODE) {
          const text = child.textContent?.trim()
          if (text) blocks.push({ type: 'text', value: text })
        } else if (child.nodeType === Node.ELEMENT_NODE) {
          const ctag = (child as HTMLElement).tagName.toLowerCase()
          if (ctag === 'img' || ctag === 'svg' || ctag === 'figure') {
            blocks.push({ type: 'html', value: (child as HTMLElement).outerHTML })
          } else {
            pushText(child as HTMLElement)
          }
        }
      }
    } else {
      pushText(el)
    }
  }

  for (const child of Array.from(container.childNodes)) {
    processNode(child)
  }

  return blocks
}

/* ====== JS 测量分页引擎 ====== */
function splitIntoPages(
  paragraphs: string[],
  pageWidth: number,
  pageHeight: number,
  fontSize: number,
  titleHeight: number,
): string[][] {
  const measureEl = document.createElement('div')
  measureEl.style.cssText = `
    position: fixed; top: -9999px; left: -9999px; visibility: hidden;
    width: ${pageWidth}px; font-size: ${fontSize}px;
    font-family: "Noto Serif SC", "Source Han Serif SC", "PingFang SC", "STSong", "SimSun", serif;
    line-height: 1.9; padding: 40px; box-sizing: border-box;
    white-space: pre-wrap; word-wrap: break-word;
  `
  document.body.appendChild(measureEl)

  const pages: string[][] = []
  let current: string[] = []
  let firstPage = true

  for (const p of paragraphs) {
    const testContent = [...current, p].join('\n\n')
    measureEl.textContent = testContent
    const limit = firstPage ? pageHeight - titleHeight : pageHeight

    if (measureEl.scrollHeight > limit && current.length > 0) {
      pages.push([...current])
      current = [p]
      firstPage = false
    } else {
      current.push(p)
    }
  }

  if (current.length > 0) pages.push([...current])

  document.body.removeChild(measureEl)
  return pages.length > 0 ? pages : [[]]
}

function splitBlocksIntoPages(
  blocks: ContentBlock[],
  pageWidth: number,
  pageHeight: number,
  fontSize: number,
  titleHeight: number,
): ContentBlock[][] {
  const measureEl = document.createElement('div')
  measureEl.style.cssText = `
    position: fixed; top: -9999px; left: -9999px; visibility: hidden;
    width: ${pageWidth}px; font-size: ${fontSize}px;
    font-family: "Noto Serif SC", "Source Han Serif SC", "PingFang SC", "STSong", "SimSun", serif;
    line-height: 1.9; padding: 40px; box-sizing: border-box;
  `
  document.body.appendChild(measureEl)

  function measureBlocks(blks: ContentBlock[]): number {
    measureEl.innerHTML = ''
    for (const block of blks) {
      if (block.type === 'text') {
        const p = document.createElement('div')
        p.style.marginBottom = '0.5em'
        p.textContent = block.value
        measureEl.appendChild(p)
      } else {
        const wrap = document.createElement('div')
        wrap.style.cssText = 'text-align: center; margin: 1.2em 0;'
        wrap.innerHTML = block.value
        const imgs = wrap.querySelectorAll('img')
        imgs.forEach(img => { img.style.maxWidth = '100%'; img.style.height = 'auto' })
        measureEl.appendChild(wrap)
      }
    }
    return measureEl.scrollHeight
  }

  const pages: ContentBlock[][] = []
  let current: ContentBlock[] = []
  let firstPage = true

  for (const block of blocks) {
    const testBlocks = [...current, block]
    const limit = firstPage ? pageHeight - titleHeight : pageHeight
    const height = measureBlocks(testBlocks)

    if (height > limit && current.length > 0) {
      pages.push([...current])
      current = [block]
      firstPage = false
    } else {
      current.push(block)
    }
  }

  if (current.length > 0) pages.push([...current])

  document.body.removeChild(measureEl)
  return pages.length > 0 ? pages : [[]]
}

/* ====== 单页/双页渲染 ====== */
function PagedView({
  paragraphs,
  htmlContent,
  title,
  fontSize,
  pageWidth,
  pageHeight,
  pageIndex,
  singlePage,
  textColor,
  onTotalPages,
}: {
  paragraphs: string[]
  htmlContent?: string
  title: string
  fontSize: number
  pageWidth: number
  pageHeight: number
  pageIndex: number
  singlePage: boolean
  textColor: string
  onTotalPages: (n: number) => void
}) {
  const titleHeight = 80

  // 将 htmlContent 解析为混合内容块，用于精确分页
  const htmlBlocks = useMemo(() => {
    if (!htmlContent) return null
    return parseHtmlToBlocks(htmlContent)
  }, [htmlContent])

  const allPages = useMemo(() => {
    if (pageWidth <= 0 || pageHeight <= 0) return [[]] as string[][]
    return splitIntoPages(paragraphs, pageWidth, pageHeight, fontSize, titleHeight)
  }, [paragraphs, pageWidth, pageHeight, fontSize, titleHeight])

  // 基于 HTML 块的分页（含图片精确测量）
  const allBlockPages = useMemo(() => {
    if (!htmlBlocks || pageWidth <= 0 || pageHeight <= 0) return null
    return splitBlocksIntoPages(htmlBlocks, pageWidth, pageHeight, fontSize, titleHeight)
  }, [htmlBlocks, pageWidth, pageHeight, fontSize, titleHeight])

  const totalPages = singlePage
    ? (allBlockPages?.length ?? allPages.length)
    : Math.ceil((allBlockPages?.length ?? allPages.length) / 2)

  useEffect(() => {
    onTotalPages(totalPages)
  }, [totalPages, onTotalPages])

  const p = Math.min(pageIndex, totalPages - 1)

  const pageStyle: React.CSSProperties = {
    width: singlePage ? '100%' : '50%',
    height: '100%',
    padding: '40px',
    boxSizing: 'border-box',
    fontSize,
    fontFamily: '"Noto Serif SC", "Source Han Serif SC", "PingFang SC", "STSong", "SimSun", serif',
    lineHeight: 1.9,
    color: textColor,
    overflow: 'hidden',
  }

  const divider = !singlePage ? (
    <div style={{ width: 1, alignSelf: 'stretch', backgroundColor: 'rgba(0,0,0,0.08)' }} />
  ) : null

  const renderBlockPage = (pageIdx: number, isFirst: boolean) => {
    if (!allBlockPages || !allBlockPages[pageIdx]) {
      return <div style={pageStyle} />
    }
    return (
      <div style={pageStyle}>
        {isFirst && (
          <h2 className="text-center mb-8 font-bold text-2xl tracking-wide">{title}</h2>
        )}
        {allBlockPages[pageIdx].map((block, i) => {
          if (block.type === 'text') {
            return <p key={i} className="mb-2 indent-8">{block.value}</p>
          }
          return (
            <div key={i} className="reader-html" style={{ textAlign: 'center', margin: '1.2em 0' }}
              dangerouslySetInnerHTML={{ __html: block.value }}
            />
          )
        })}
      </div>
    )
  }

  const renderTextPage = (pageIdx: number, isFirst: boolean) => {
    const content = allPages[pageIdx]
    if (!content) {
      return <div style={pageStyle} />
    }
    return (
      <div style={pageStyle}>
        {isFirst && (
          <h2 className="text-center mb-8 font-bold text-2xl tracking-wide">{title}</h2>
        )}
        {content.map((para, i) =>
          para.trim()
            ? <p key={i} className="mb-2 indent-8">{para}</p>
            : <div key={i} className="h-2" />
        )}
      </div>
    )
  }

  // 双页模式下，左页是偶数索引页，右页是奇数索引页
  const leftIdx = singlePage ? p : p * 2
  const rightIdx = singlePage ? -1 : p * 2 + 1

  return (
    <div className="w-full h-full flex items-stretch overflow-hidden select-none">
      {singlePage ? (
        <motion.div
          key={p}
          initial={{ opacity: 0.6 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.2 }}
          className="w-full h-full"
        >
          {allBlockPages
            ? renderBlockPage(leftIdx, true)
            : renderTextPage(leftIdx, true)}
        </motion.div>
      ) : (
        <motion.div
          key={p}
          initial={{ opacity: 0.6 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.2 }}
          className="w-full h-full flex items-stretch"
        >
          {allBlockPages
            ? renderBlockPage(leftIdx, true)
            : renderTextPage(leftIdx, true)}
          {divider}
          {allBlockPages
            ? renderBlockPage(rightIdx, false)
            : renderTextPage(rightIdx, false)}
        </motion.div>
      )}
    </div>
  )
}

/* ====== ReaderPage ====== */
export default function ReaderPage({ book, settings, onSettingsChange, onClose, onBookUpdate }: Props) {
  const [chapterIndex, setChapterIndex] = useState(book.progress.chapterIndex)
  const [scrollOffset, setScrollOffset] = useState(book.progress.scrollOffset)
  const [pageIndex, setPageIndex] = useState(0)
  const [totalPages, setTotalPages] = useState(1)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [containerSize, setContainerSize] = useState({ w: 0, h: 0 })
  const scrollRef = useRef<HTMLDivElement>(null)
  const pagedWrapRef = useRef<HTMLDivElement>(null)

  const chapter = book.chapters[chapterIndex]
  const isPaged = settings.pageMode === 'single' || settings.pageMode === 'double'
  const isSingle = settings.pageMode === 'single'

  // 翻页模式：监听容器尺寸
  useEffect(() => {
    if (!isPaged || !pagedWrapRef.current) return
    const el = pagedWrapRef.current
    const update = () => setContainerSize({ w: el.clientWidth, h: el.clientHeight })
    update()
    const obs = new ResizeObserver(update)
    obs.observe(el)
    return () => obs.disconnect()
  }, [isPaged, sidebarOpen])

  // 恢复位置
  useEffect(() => {
    if (!isPaged && scrollRef.current && book.progress.scrollOffset > 0) {
      scrollRef.current.scrollTop = book.progress.scrollOffset
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // 自动保存
  useEffect(() => {
    const t = setInterval(() => {
      const offset = isPaged ? pageIndex * 1000 : scrollOffset
      updateBookProgress(book.id, chapterIndex, offset)
    }, 2000)
    return () => clearInterval(t)
  }, [book.id, chapterIndex, scrollOffset, pageIndex, isPaged])

  const handleScroll = useCallback(() => {
    if (scrollRef.current) setScrollOffset(scrollRef.current.scrollTop)
  }, [])

  // === 滚动模式导航 ===
  const goNextChapter = useCallback(() => {
    if (chapterIndex < book.chapters.length - 1) {
      setChapterIndex(c => c + 1)
      setScrollOffset(0)
      setPageIndex(0)
      setTimeout(() => { if (scrollRef.current) scrollRef.current.scrollTop = 0 }, 50)
    }
  }, [chapterIndex, book.chapters.length])

  const goPrevChapter = useCallback(() => {
    if (chapterIndex > 0) {
      setChapterIndex(c => c - 1)
      setScrollOffset(0)
      setPageIndex(0)
      setTimeout(() => {
        if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight
      }, 50)
    }
  }, [chapterIndex])

  // Scroll: Space / click-right → 下一章; click-left → 上一章
  const scrollChapterNext = useCallback(() => goNextChapter(), [goNextChapter])
  const scrollChapterPrev = useCallback(() => goPrevChapter(), [goPrevChapter])

  // 键盘 ↑↓ 滚动
  const scrollByKeyboard = useCallback((dir: 1 | -1) => {
    const el = scrollRef.current
    if (!el) return
    el.scrollBy({ top: dir * 60, behavior: 'smooth' })
  }, [])

  // === 翻页模式导航 ===
  const pageNext = useCallback(() => {
    if (pageIndex < totalPages - 1) {
      setPageIndex(p => p + 1)
    } else {
      goNextChapter()
    }
  }, [pageIndex, totalPages, goNextChapter])

  const pagePrev = useCallback(() => {
    if (pageIndex > 0) {
      setPageIndex(p => p - 1)
    } else {
      goPrevChapter()
    }
  }, [pageIndex, goPrevChapter])

  const handleNext = isPaged ? pageNext : scrollChapterNext
  const handlePrev = isPaged ? pagePrev : scrollChapterPrev

  // 跳转章节
  const jumpToChapter = useCallback((idx: number) => {
    setChapterIndex(idx)
    setPageIndex(0)
    setScrollOffset(0)
  }, [])

  // === 书签 ===
  const handleAddBookmark = useCallback(() => {
    const ch = book.chapters[chapterIndex]
    const snippet = ch?.content.slice(0, 30).replace(/\s/g, '') ?? ''
    const bm: Bookmark = {
      id: Date.now().toString(36),
      chapterIndex,
      scrollOffset: isPaged ? pageIndex * 1000 : scrollOffset,
      text: snippet || '书签',
      createdAt: Date.now(),
    }
    addBookmark(book.id, bm)
    onBookUpdate({ ...book, bookmarks: [...book.bookmarks, bm] })
  }, [book, chapterIndex, scrollOffset, pageIndex, isPaged, onBookUpdate])

  const handleRemoveBookmark = useCallback((id: string) => {
    removeBookmark(book.id, id)
    onBookUpdate({ ...book, bookmarks: book.bookmarks.filter(b => b.id !== id) })
  }, [book, onBookUpdate])

  const handleJumpBookmark = useCallback((bm: Bookmark) => {
    setChapterIndex(bm.chapterIndex)
    if (isPaged) {
      setPageIndex(Math.floor(bm.scrollOffset / 1000))
    } else {
      setScrollOffset(bm.scrollOffset)
      setTimeout(() => {
        if (scrollRef.current) scrollRef.current.scrollTop = bm.scrollOffset
      }, 50)
    }
  }, [isPaged])

  const updateSetting = useCallback(<K extends keyof ReadingSettings>(key: K, value: ReadingSettings[K]) => {
    const updated = { ...settings, [key]: value }
    onSettingsChange(updated)
    saveSettings(updated)
  }, [settings, onSettingsChange])

  // === 键盘 ===
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (isPaged) {
        if (e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' ') { e.preventDefault(); pageNext() }
        else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); pagePrev() }
      } else {
        if (e.key === 'ArrowRight' || e.key === 'PageDown') { e.preventDefault(); goNextChapter() }
        else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); goPrevChapter() }
        else if (e.key === 'ArrowUp') { e.preventDefault(); scrollByKeyboard(-1) }
        else if (e.key === 'ArrowDown') { e.preventDefault(); scrollByKeyboard(1) }
        else if (e.key === ' ') { e.preventDefault(); goNextChapter() }
      }
      if (e.key === 'b' && e.ctrlKey) { e.preventDefault(); handleAddBookmark() }
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [isPaged, pageNext, pagePrev, goNextChapter, goPrevChapter, scrollByKeyboard, handleAddBookmark])

  // Ctrl+滚轮调字号
  useEffect(() => {
    const h = (e: WheelEvent) => {
      if (e.ctrlKey) {
        e.preventDefault()
        const n = Math.min(28, Math.max(14, settings.fontSize + (e.deltaY < 0 ? 1 : -1)))
        if (n !== settings.fontSize) updateSetting('fontSize', n)
      }
    }
    window.addEventListener('wheel', h, { passive: false })
    return () => window.removeEventListener('wheel', h)
  }, [settings, updateSetting])

  // 点击：滚动模式→切章，翻页模式→翻页
  const handleClick = useCallback((e: React.MouseEvent) => {
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect()
    const x = e.clientX - rect.left
    const w = rect.width
    if (isPaged) {
      if (x < w * 0.25) pagePrev()
      else if (x > w * 0.75) pageNext()
    } else {
      if (x < w * 0.25) goPrevChapter()
      else if (x > w * 0.75) goNextChapter()
    }
  }, [isPaged, pagePrev, pageNext, goPrevChapter, goNextChapter])

  // 主题
  const bgMap = { light: '#faf9f7', sepia: '#f4ecd8', dark: '#1a1917' }
  const textMap = { light: '#292524', sepia: '#5b4636', dark: '#d6d3d1' }
  const bg = bgMap[settings.theme]
  const fg = textMap[settings.theme]

  // 进度文字
  const progressText = isPaged
    ? `${pageIndex + 1} / ${totalPages}`
    : (scrollRef.current ? `${Math.min(100, Math.round(
        (scrollOffset / Math.max(1, scrollRef.current.scrollHeight - scrollRef.current.clientHeight)) * 100
      ))}%` : '0%')

  return (
    <div className="h-full flex flex-col relative" style={{ backgroundColor: bg }}>
      {/* Top bar */}
      <header className="h-11 flex items-center gap-3 px-3 shrink-0 z-30"
        style={{ borderBottom: '1px solid rgba(0,0,0,0.06)' }}
      >
        <button onClick={onClose} className="flex items-center gap-1.5 px-2 py-1 rounded-lg
          hover:bg-black/5 transition-colors cursor-pointer" style={{ color: fg }}>
          <ArrowLeft size={17} strokeWidth={1.5} />
          <span className="text-sm">{book.title}</span>
        </button>
        <span className="text-sm opacity-50 truncate" style={{ color: fg }}>
          {chapter?.title ?? ''}
        </span>
        <div className="ml-auto flex items-center gap-0.5">
          <button onClick={() => setSidebarOpen(!sidebarOpen)}
            className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-black/5
              transition-colors cursor-pointer" style={{ color: fg }} title="目录">
            <List size={17} strokeWidth={1.5} />
          </button>
          <button onClick={handleAddBookmark}
            className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-black/5
              transition-colors cursor-pointer" style={{ color: fg }} title="添加书签">
            <BookmarkPlus size={17} strokeWidth={1.5} />
          </button>
          <button onClick={() => setSettingsOpen(!settingsOpen)}
            className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-black/5
              transition-colors cursor-pointer" style={{ color: fg }} title="设置">
            <Settings size={17} strokeWidth={1.5} />
          </button>
        </div>
      </header>

      {/* 内容区 */}
      <div className="flex flex-1 overflow-hidden relative">
        {sidebarOpen && (
          <Sidebar
            chapters={book.chapters}
            currentChapter={chapterIndex}
            bookmarks={book.bookmarks}
            onJumpChapter={(idx) => { jumpToChapter(idx); setSidebarOpen(false) }}
            onJumpBookmark={(bm) => { handleJumpBookmark(bm); setSidebarOpen(false) }}
            onRemoveBookmark={handleRemoveBookmark}
            onClose={() => setSidebarOpen(false)}
          />
        )}

        {/* ---- 翻页模式 ---- */}
        {isPaged && chapter && (
          <div
            ref={pagedWrapRef}
            className="flex-1 cursor-pointer"
            onClick={handleClick}
          >
            <PagedView
              paragraphs={chapter.content.split('\n')}
              htmlContent={chapter.htmlContent}
              title={chapter.title}
              fontSize={settings.fontSize}
              pageWidth={containerSize.w || 600}
              pageHeight={containerSize.h || 400}
              pageIndex={pageIndex}
              singlePage={isSingle}
              textColor={fg}
              onTotalPages={setTotalPages}
            />
          </div>
        )}

        {/* ---- 滚动模式 ---- */}
        {!isPaged && (
          <div
            ref={scrollRef}
            className="flex-1 overflow-y-auto"
            onScroll={handleScroll}
            onClick={handleClick}
          >
            <div
              className="reader-text max-w-2xl mx-auto px-10 py-12 min-h-full"
              style={{ fontSize: settings.fontSize, color: fg }}
            >
              {chapter ? (
                <motion.div
                  key={chapterIndex}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3 }}
                >
                  <h2 className="text-center mb-10 font-bold text-2xl tracking-wide">{chapter.title}</h2>
                  {chapter.htmlContent ? (
                    <div
                      className="reader-html"
                      dangerouslySetInnerHTML={{ __html: chapter.htmlContent }}
                    />
                  ) : (
                    chapter.content.split('\n').map((p, i) =>
                      p.trim()
                        ? <p key={i} className="mb-3 indent-8" style={{ lineHeight: 1.9 }}>{p}</p>
                        : <div key={i} className="h-3" />
                    )
                  )}
                </motion.div>
              ) : (
                <p className="text-center mt-20 opacity-40">暂无内容</p>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Footer */}
      <footer className="h-8 flex items-center justify-between px-4 shrink-0 text-xs opacity-40"
        style={{ borderTop: '1px solid rgba(0,0,0,0.06)', color: fg }}>
        <span>{chapterIndex + 1} / {book.chapters.length}</span>
        <span>{progressText}</span>
        <span className="flex items-center gap-3">
          <button onClick={handlePrev} className="hover:opacity-80 cursor-pointer"
            disabled={chapterIndex === 0 && pageIndex === 0 && scrollOffset === 0}>
            <ChevronLeft size={14} strokeWidth={1.5} />
          </button>
          <button onClick={handleNext} className="hover:opacity-80 cursor-pointer"
            disabled={chapterIndex >= book.chapters.length - 1 && pageIndex >= totalPages - 1}>
            <ChevronRight size={14} strokeWidth={1.5} />
          </button>
        </span>
      </footer>

      <ReaderSettings
        open={settingsOpen}
        settings={settings}
        onClose={() => setSettingsOpen(false)}
        onChange={updateSetting}
      />
    </div>
  )
}
