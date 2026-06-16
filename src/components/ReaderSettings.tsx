import { motion, AnimatePresence } from 'framer-motion'
import { X, Type, Sun, Moon, Sunrise, ScrollText, BookOpen, Columns } from 'lucide-react'
import type { ReadingSettings, PageMode } from '../types'

interface Props {
  open: boolean
  settings: ReadingSettings
  onClose: () => void
  onChange: <K extends keyof ReadingSettings>(key: K, value: ReadingSettings[K]) => void
}

const FONT_SIZES = [14, 16, 18, 20, 22, 24, 28]

const THEMES: { key: ReadingSettings['theme']; label: string; icon: typeof Sun }[] = [
  { key: 'light', label: '亮色', icon: Sun },
  { key: 'sepia', label: '护眼', icon: Sunrise },
  { key: 'dark', label: '暗色', icon: Moon },
]

const PAGE_MODES: { key: PageMode; label: string; icon: typeof ScrollText }[] = [
  { key: 'scroll', label: '滚动', icon: ScrollText },
  { key: 'single', label: '单页', icon: BookOpen },
  { key: 'double', label: '双页', icon: Columns },
]

export default function ReaderSettings({ open, settings, onClose, onChange }: Props) {
  return (
    <AnimatePresence>
      {open && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="fixed inset-0 z-40"
            onClick={onClose}
          />

          {/* Panel */}
          <motion.div
            initial={{ opacity: 0, y: 8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
            className="absolute top-12 right-4 z-50 w-72 rounded-2xl p-5 shadow-lg"
            style={{
              backgroundColor: 'var(--card)',
              border: '1px solid var(--border)',
              boxShadow: 'var(--shadow-hover)',
            }}
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
                阅读设置
              </h3>
              <button onClick={onClose} className="cursor-pointer"
                style={{ color: 'var(--text-tertiary)' }}>
                <X size={16} strokeWidth={1.5} />
              </button>
            </div>

            {/* Font size */}
            <div className="mb-4">
              <div className="flex items-center gap-2 mb-2">
                <Type size={14} style={{ color: 'var(--text-tertiary)' }} strokeWidth={1.5} />
                <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>字号</span>
                <span className="ml-auto text-xs" style={{ color: 'var(--text-tertiary)' }}>
                  {settings.fontSize}px
                </span>
              </div>
              <div className="flex items-center gap-1">
                {FONT_SIZES.map(size => (
                  <button
                    key={size}
                    onClick={() => onChange('fontSize', size)}
                    className="flex-1 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer"
                    style={{
                      backgroundColor: settings.fontSize === size ? 'var(--accent-subtle)' : 'var(--surface-alt)',
                      color: settings.fontSize === size ? 'var(--accent)' : 'var(--text-secondary)',
                    }}
                  >
                    {size}
                  </button>
                ))}
              </div>
            </div>

            {/* Theme */}
            <div className="mb-4">
              <div className="flex items-center gap-2 mb-2">
                <Sun size={14} style={{ color: 'var(--text-tertiary)' }} strokeWidth={1.5} />
                <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>主题</span>
              </div>
              <div className="flex gap-2">
                {THEMES.map(t => (
                  <button
                    key={t.key}
                    onClick={() => onChange('theme', t.key)}
                    className="flex-1 flex flex-col items-center gap-1.5 py-3 rounded-lg
                      text-xs transition-colors cursor-pointer"
                    style={{
                      backgroundColor: settings.theme === t.key ? 'var(--accent-subtle)' : 'var(--surface-alt)',
                      color: settings.theme === t.key ? 'var(--accent)' : 'var(--text-secondary)',
                    }}
                  >
                    <t.icon size={16} strokeWidth={1.5} />
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Page mode */}
            <div>
              <div className="flex items-center gap-2 mb-2">
                <BookOpen size={14} style={{ color: 'var(--text-tertiary)' }} strokeWidth={1.5} />
                <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>翻页模式</span>
              </div>
              <div className="flex gap-2">
                {PAGE_MODES.map(pm => (
                  <button
                    key={pm.key}
                    onClick={() => onChange('pageMode', pm.key)}
                    className="flex-1 flex flex-col items-center gap-1.5 py-3 rounded-lg
                      text-xs transition-colors cursor-pointer"
                    style={{
                      backgroundColor: settings.pageMode === pm.key ? 'var(--accent-subtle)' : 'var(--surface-alt)',
                      color: settings.pageMode === pm.key ? 'var(--accent)' : 'var(--text-secondary)',
                    }}
                  >
                    <pm.icon size={16} strokeWidth={1.5} />
                    {pm.label}
                  </button>
                ))}
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  )
}
