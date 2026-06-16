import { useState } from 'react'
import type { Chapter, Bookmark } from '../types'

type Tab = 'toc' | 'bookmarks'

interface Props {
  chapters: Chapter[]
  currentChapter: number
  bookmarks: Bookmark[]
  onJumpChapter: (idx: number) => void
  onJumpBookmark: (bm: Bookmark) => void
  onRemoveBookmark: (id: string) => void
  onClose: () => void
}

export default function Sidebar({
  chapters,
  currentChapter,
  bookmarks,
  onJumpChapter,
  onJumpBookmark,
  onRemoveBookmark,
  onClose,
}: Props) {
  const [tab, setTab] = useState<Tab>('toc')

  return (
    <aside className="w-64 shrink-0 border-r border-black/10 flex flex-col bg-black/5">
      {/* Tabs */}
      <div className="flex border-b border-black/10 shrink-0">
        <button
          onClick={() => setTab('toc')}
          className={`flex-1 py-2.5 text-sm font-medium transition-colors cursor-pointer
            ${tab === 'toc' ? 'border-b-2 border-blue-500 text-blue-600' : 'opacity-60 hover:opacity-100'}`}
        >
          目录
        </button>
        <button
          onClick={() => setTab('bookmarks')}
          className={`flex-1 py-2.5 text-sm font-medium transition-colors cursor-pointer
            ${tab === 'bookmarks' ? 'border-b-2 border-blue-500 text-blue-600' : 'opacity-60 hover:opacity-100'}`}
        >
          书签 ({bookmarks.length})
        </button>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto">
        {tab === 'toc' ? (
          <div className="py-2">
            {chapters.map((ch, i) => (
              <button
                key={i}
                onClick={() => { onJumpChapter(i); onClose() }}
                className={`w-full text-left px-4 py-2 text-sm truncate transition-colors cursor-pointer
                  ${i === currentChapter
                    ? 'bg-blue-500/20 text-blue-600 font-medium'
                    : 'hover:bg-black/10'}`}
              >
                {ch.title}
              </button>
            ))}
          </div>
        ) : (
          <div className="py-2">
            {bookmarks.length === 0 ? (
              <p className="text-sm opacity-50 text-center py-8">暂无书签，阅读时按 Ctrl+B 添加</p>
            ) : (
              bookmarks.map(bm => {
                const ch = chapters[bm.chapterIndex]
                return (
                  <div
                    key={bm.id}
                    className="flex items-center gap-2 px-4 py-2 hover:bg-black/10 group cursor-pointer"
                    onClick={() => { onJumpBookmark(bm); onClose() }}
                  >
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{ch?.title ?? `第${bm.chapterIndex + 1}章`}</p>
                      <p className="text-xs opacity-50 truncate">{bm.text}</p>
                    </div>
                    <button
                      onClick={e => { e.stopPropagation(); onRemoveBookmark(bm.id) }}
                      className="text-xs opacity-0 group-hover:opacity-50 hover:opacity-100 hover:text-red-500
                        transition-all cursor-pointer shrink-0"
                    >
                      ✕
                    </button>
                  </div>
                )
              })
            )}
          </div>
        )}
      </div>
    </aside>
  )
}
