import { useState, useCallback, useMemo } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Search, Plus, Upload } from 'lucide-react'
import type { Book } from '../types'
import { parseTxtChapters } from '../lib/parser'
import { parseEpub } from '../lib/epub'
import { addBook, removeBook } from '../lib/store'
import BookCard from './BookCard'

interface Props {
  books: Book[]
  onBooksChange: (books: Book[]) => void
  onOpenBook: (book: Book) => void
}

export default function BookshelfPage({ books, onBooksChange, onOpenBook }: Props) {
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(false)
  const [dragOver, setDragOver] = useState(false)

  const filtered = useMemo(() => {
    if (!search.trim()) return books
    const q = search.toLowerCase()
    return books.filter(b =>
      b.title.toLowerCase().includes(q) || b.author.toLowerCase().includes(q)
    )
  }, [books, search])

  const importFile = useCallback(async (filePath: string) => {
    setLoading(true)
    try {
      const info = await window.electronAPI.getFileInfo(filePath)
      if (!info) return

      const ext = filePath.split('.').pop()?.toLowerCase()
      const isEpub = ext === 'epub'

      let chapters, title, author, coverUrl: string | null = null

      if (isEpub) {
        const result = await parseEpub(filePath)
        chapters = result.chapters
        title = result.metadata.title
        author = result.metadata.author
        coverUrl = result.coverBase64
      } else {
        const text = await window.electronAPI.readText(filePath)
        chapters = parseTxtChapters(text)
        title = info.name
        author = '未知作者'
      }

      const book: Book = {
        id: Date.now().toString(36) + Math.random().toString(36).slice(2, 8),
        filePath,
        title,
        author,
        coverUrl,
        format: isEpub ? 'epub' : 'txt',
        chapters,
        progress: { chapterIndex: 0, scrollOffset: 0 },
        bookmarks: [],
        addedAt: Date.now(),
        lastReadAt: 0,
      }

      await addBook(book)
      onBooksChange([...books.filter(b => b.filePath !== filePath), book])
    } catch (err: any) {
      console.error('Import failed:', err)
    } finally {
      setLoading(false)
    }
  }, [books, onBooksChange])

  const handleClickImport = async () => {
    const filePath = await window.electronAPI.openFile([
      { name: '电子书', extensions: ['txt', 'epub'] },
    ])
    if (filePath) importFile(filePath)
  }

  const handleDelete = async (id: string) => {
    await removeBook(id)
    onBooksChange(books.filter(b => b.id !== id))
  }

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault()
    setDragOver(true)
  }

  const handleDragLeave = () => setDragOver(false)

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    setDragOver(false)
    for (let i = 0; i < e.dataTransfer.files.length; i++) {
      const path = (e.dataTransfer.files[i] as any).path
      if (path) importFile(path)
    }
  }

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <header className="shrink-0 px-8 pt-8 pb-4">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight" style={{ color: 'var(--text-primary)' }}>
              书架
            </h1>
            <p className="text-sm mt-1" style={{ color: 'var(--text-tertiary)' }}>
              {books.length} 本书
            </p>
          </div>

          <button
            onClick={handleClickImport}
            disabled={loading}
            className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium
              transition-all duration-150 cursor-pointer"
            style={{
              backgroundColor: 'var(--accent)',
              color: '#fff',
              opacity: loading ? 0.6 : 1,
            }}
          >
            <Plus size={16} strokeWidth={1.8} />
            {loading ? '导入中…' : '导入书籍'}
          </button>
        </div>

        {/* Search */}
        <div className="relative max-w-sm">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2"
            style={{ color: 'var(--text-tertiary)' }} strokeWidth={1.5} />
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="搜索书名或作者…"
            className="w-full pl-9 pr-4 py-2 rounded-lg text-sm outline-none
              transition-colors duration-150 placeholder:text-[var(--text-tertiary)]"
            style={{
              backgroundColor: 'var(--surface-alt)',
              color: 'var(--text-primary)',
              border: '1px solid var(--border)',
            }}
          />
        </div>
      </header>

      {/* Book grid */}
      <main
        className="flex-1 overflow-y-auto px-8 pb-8"
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >
        <AnimatePresence mode="wait">
          {filtered.length === 0 ? (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="h-full flex flex-col items-center justify-center -mt-12"
            >
              <div
                className={`w-full max-w-md rounded-2xl border-2 border-dashed p-12 text-center
                  transition-colors duration-200 cursor-pointer
                  ${dragOver ? 'border-indigo-300 bg-indigo-50/50 dark:bg-indigo-900/10' : ''}`}
                style={{ borderColor: dragOver ? 'var(--accent)' : 'var(--border)' }}
                onClick={handleClickImport}
              >
                <Upload size={28} className="mx-auto mb-3" style={{ color: 'var(--text-tertiary)' }}
                  strokeWidth={1.2} />
                <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
                  {search ? '没有匹配的书籍' : '拖拽文件到此处，或点击导入'}
                </p>
                <p className="text-xs mt-1" style={{ color: 'var(--text-tertiary)' }}>
                  支持 TXT / EPUB 格式
                </p>
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="grid"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="grid gap-5"
              style={{
                gridTemplateColumns: 'repeat(auto-fill, minmax(152px, 1fr))',
              }}
            >
              {filtered.map((book, i) => (
                <BookCard
                  key={book.id}
                  book={book}
                  onOpen={onOpenBook}
                  onDelete={handleDelete}
                  index={i}
                />
              ))}
            </motion.div>
          )}
        </AnimatePresence>
      </main>
    </div>
  )
}
