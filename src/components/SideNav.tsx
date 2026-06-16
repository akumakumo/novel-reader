import { motion } from 'framer-motion'
import { Library, BookOpen, Settings } from 'lucide-react'

export type Page = 'bookshelf' | 'reader' | 'settings'

interface Props {
  active: Page
  onChange: (page: Page) => void
  hasCurrentBook: boolean
}

const items: { id: Page; icon: typeof Library; label: string }[] = [
  { id: 'bookshelf', icon: Library, label: '书架' },
  { id: 'reader', icon: BookOpen, label: '阅读' },
  { id: 'settings', icon: Settings, label: '设置' },
]

export default function SideNav({ active, onChange, hasCurrentBook }: Props) {
  return (
    <nav className="w-14 h-screen flex flex-col items-center py-4 gap-1 shrink-0"
      style={{ backgroundColor: 'var(--sidebar)', borderRight: '1px solid var(--border)' }}
    >
      {/* Logo */}
      <div className="mb-4 w-9 h-9 rounded-xl flex items-center justify-center"
        style={{ backgroundColor: 'var(--accent-subtle)' }}
      >
        <BookOpen size={18} style={{ color: 'var(--accent)' }} strokeWidth={1.5} />
      </div>

      {/* Nav items */}
      {items.map(item => {
        const isActive = active === item.id
        const disabled = item.id === 'reader' && !hasCurrentBook

        return (
          <button
            key={item.id}
            onClick={() => !disabled && onChange(item.id)}
            disabled={disabled}
            className="relative w-9 h-9 flex items-center justify-center rounded-xl
              transition-colors duration-150 group cursor-pointer"
            style={{
              color: isActive ? 'var(--accent)' : disabled ? 'var(--text-tertiary)' : 'var(--text-secondary)',
              backgroundColor: isActive ? 'var(--accent-subtle)' : 'transparent',
              opacity: disabled ? 0.35 : 1,
            }}
            title={item.label}
          >
            <item.icon size={19} strokeWidth={isActive ? 1.8 : 1.3} />
            {isActive && (
              <motion.div
                layoutId="nav-indicator"
                className="absolute left-0 top-1/2 -translate-y-1/2 w-0.5 h-5 rounded-full"
                style={{ backgroundColor: 'var(--accent)' }}
                transition={{ type: 'spring', stiffness: 500, damping: 30 }}
              />
            )}
          </button>
        )
      })}
    </nav>
  )
}
