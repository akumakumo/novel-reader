import { useState, useEffect, useCallback } from 'react'
import type { Book, ReadingSettings } from './types'
import { loadBooks, loadSettings, getCurrentBookId, setCurrentBookId } from './lib/store'
import SideNav from './components/SideNav'
import BookshelfPage from './components/BookshelfPage'
import ReaderPage from './components/ReaderPage'
import SettingsPage from './components/SettingsPage'
import type { Page } from './components/SideNav'

export default function App() {
  const [page, setPage] = useState<Page>('bookshelf')
  const [books, setBooks] = useState<Book[]>([])
  const [currentBook, setCurrentBook] = useState<Book | null>(null)
  const [settings, setSettings] = useState<ReadingSettings>({
    fontSize: 18,
    theme: 'light',
    pageMode: 'scroll',
    sidebarOpen: false,
  })

  useEffect(() => {
    (async () => {
      const [loadedBooks, loadedSettings, bookId] = await Promise.all([
        loadBooks(),
        loadSettings(),
        getCurrentBookId(),
      ])
      setBooks(loadedBooks)
      setSettings(loadedSettings)
      if (bookId) {
        const book = loadedBooks.find(b => b.id === bookId)
        if (book) {
          setCurrentBook(book)
          setPage('reader')
        }
      }
    })()
  }, [])

  const openBook = useCallback(async (book: Book) => {
    setCurrentBook(book)
    setPage('reader')
    await setCurrentBookId(book.id)
  }, [])

  const closeBook = useCallback(async () => {
    setPage('bookshelf')
    setCurrentBook(null)
    await setCurrentBookId(null)
  }, [])

  return (
    <div className="h-screen flex overflow-hidden"
      style={{ backgroundColor: 'var(--surface)' }}
    >
      <SideNav
        active={page}
        onChange={setPage}
        hasCurrentBook={currentBook !== null}
      />

      <main className="flex-1 overflow-hidden">
        {page === 'bookshelf' && (
          <BookshelfPage
            books={books}
            onBooksChange={setBooks}
            onOpenBook={openBook}
          />
        )}
        {page === 'reader' && currentBook && (
          <ReaderPage
            book={currentBook}
            settings={settings}
            onSettingsChange={setSettings}
            onClose={closeBook}
            onBookUpdate={setCurrentBook}
          />
        )}
        {page === 'settings' && (
          <SettingsPage
            settings={settings}
            onChange={setSettings}
          />
        )}
      </main>
    </div>
  )
}
