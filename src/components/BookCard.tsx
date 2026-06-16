import { motion } from 'framer-motion'
import type { Book } from '../types'

interface Props {
  book: Book
  onOpen: (book: Book) => void
  onDelete: (id: string) => void
  index: number
}

export default function BookCard({ book, onOpen, onDelete, index }: Props) {
  const progress = book.chapters.length > 0
    ? Math.round(((book.progress.chapterIndex + 1) / book.chapters.length) * 100)
    : 0

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.04, duration: 0.35, ease: 'easeOut' }}
      className="group relative cursor-pointer"
      onClick={() => onOpen(book)}
    >
      {/* Cover */}
      <div
        className="aspect-[3/4] rounded-xl overflow-hidden mb-3 relative"
        style={{
          backgroundColor: 'var(--surface-alt)',
          border: '1px solid var(--border)',
          boxShadow: 'var(--shadow-card)',
        }}
      >
        {book.coverUrl ? (
          <img src={book.coverUrl} alt={book.title} className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center p-4"
            style={{ color: 'var(--text-tertiary)' }}
          >
            <span className="text-3xl mb-2 opacity-40">{book.format === 'epub' ? '📖' : '📄'}</span>
            <span className="text-xs text-center line-clamp-2 opacity-50">{book.title}</span>
          </div>
        )}

        {/* Hover overlay */}
        <div className="absolute inset-0 bg-black/0 group-hover:bg-black/5 transition-colors duration-200" />

        {/* Progress bar */}
        {progress > 0 && (
          <div className="absolute bottom-0 left-0 right-0 h-0.5" style={{ backgroundColor: 'var(--border)' }}>
            <div
              className="h-full transition-all duration-500"
              style={{ width: `${progress}%`, backgroundColor: 'var(--accent)' }}
            />
          </div>
        )}
      </div>

      {/* Info */}
      <h3 className="text-sm font-medium truncate" style={{ color: 'var(--text-primary)' }}>
        {book.title}
      </h3>
      <p className="text-xs mt-0.5 truncate" style={{ color: 'var(--text-tertiary)' }}>
        {book.author} · {book.chapters.length} 章
      </p>

      {/* Delete button */}
      <button
        onClick={e => { e.stopPropagation(); onDelete(book.id) }}
        className="absolute top-1.5 right-1.5 w-6 h-6 flex items-center justify-center
          rounded-full opacity-0 group-hover:opacity-100 transition-all duration-150
          hover:bg-red-50 dark:hover:bg-red-900/20 cursor-pointer"
        style={{ color: 'var(--text-tertiary)' }}
        title="移除"
      >
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor"
          strokeWidth="2" strokeLinecap="round">
          <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
        </svg>
      </button>
    </motion.div>
  )
}
