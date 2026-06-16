import type { Book, ReadingSettings } from '../types'

const BOOKS_KEY = 'books'
const SETTINGS_KEY = 'settings'
const CURRENT_BOOK_KEY = 'currentBookId'

export async function loadBooks(): Promise<Book[]> {
  return (await window.electronAPI.storeGet(BOOKS_KEY)) ?? []
}

export async function saveBooks(books: Book[]): Promise<void> {
  await window.electronAPI.storeSet(BOOKS_KEY, books)
}

export async function addBook(book: Book): Promise<void> {
  const books = await loadBooks()
  // 去重
  const idx = books.findIndex(b => b.filePath === book.filePath)
  if (idx >= 0) books[idx] = book
  else books.push(book)
  await saveBooks(books)
}

export async function removeBook(id: string): Promise<void> {
  const books = await loadBooks()
  await saveBooks(books.filter(b => b.id !== id))
}

export async function updateBookProgress(
  id: string,
  chapterIndex: number,
  scrollOffset: number,
): Promise<void> {
  const books = await loadBooks()
  const book = books.find(b => b.id === id)
  if (book) {
    book.progress = { chapterIndex, scrollOffset }
    book.lastReadAt = Date.now()
    await saveBooks(books)
  }
}

export async function addBookmark(
  bookId: string,
  bookmark: Book['bookmarks'][0],
): Promise<void> {
  const books = await loadBooks()
  const book = books.find(b => b.id === bookId)
  if (book) {
    book.bookmarks.push(bookmark)
    await saveBooks(books)
  }
}

export async function removeBookmark(bookId: string, bookmarkId: string): Promise<void> {
  const books = await loadBooks()
  const book = books.find(b => b.id === bookId)
  if (book) {
    book.bookmarks = book.bookmarks.filter(bm => bm.id !== bookmarkId)
    await saveBooks(books)
  }
}

export async function loadSettings(): Promise<ReadingSettings> {
  return (await window.electronAPI.storeGet(SETTINGS_KEY)) ?? {
    fontSize: 18,
    theme: 'light',
    sidebarOpen: false,
  }
}

export async function saveSettings(settings: ReadingSettings): Promise<void> {
  await window.electronAPI.storeSet(SETTINGS_KEY, settings)
}

export async function getCurrentBookId(): Promise<string | null> {
  return await window.electronAPI.storeGet(CURRENT_BOOK_KEY)
}

export async function setCurrentBookId(id: string | null): Promise<void> {
  await window.electronAPI.storeSet(CURRENT_BOOK_KEY, id)
}
