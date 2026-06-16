import type { ReadingSettings, PageMode } from '../types'
import { saveSettings } from '../lib/store'
import { Type, Palette, Monitor, BookOpen } from 'lucide-react'

interface Props {
  settings: ReadingSettings
  onChange: (s: ReadingSettings) => void
}

const FONT_SIZES = [14, 16, 18, 20, 22, 24, 28]

export default function SettingsPage({ settings, onChange }: Props) {
  const update = <K extends keyof ReadingSettings>(key: K, value: ReadingSettings[K]) => {
    const updated = { ...settings, [key]: value }
    onChange(updated)
    saveSettings(updated)
  }

  const sectionClass = "rounded-xl p-5"
  const sectionStyle = { backgroundColor: 'var(--card)', border: '1px solid var(--border)' }

  return (
    <div className="h-full overflow-y-auto">
      <div className="max-w-lg mx-auto px-8 py-8 space-y-6">
        <h1 className="text-2xl font-semibold tracking-tight mb-8" style={{ color: 'var(--text-primary)' }}>
          设置
        </h1>

        {/* Default reading settings */}
        <section className={sectionClass} style={sectionStyle}>
          <div className="flex items-center gap-2 mb-4">
            <Type size={16} style={{ color: 'var(--text-tertiary)' }} strokeWidth={1.5} />
            <h3 className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
              默认阅读设置
            </h3>
          </div>

          <div className="space-y-4">
            {/* Font size */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>默认字号</span>
                <span className="text-xs font-medium" style={{ color: 'var(--accent)' }}>
                  {settings.fontSize}px
                </span>
              </div>
              <div className="flex gap-1">
                {FONT_SIZES.map(s => (
                  <button
                    key={s}
                    onClick={() => update('fontSize', s)}
                    className="flex-1 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer"
                    style={{
                      backgroundColor: s === settings.fontSize ? 'var(--accent-subtle)' : 'var(--surface-alt)',
                      color: s === settings.fontSize ? 'var(--accent)' : 'var(--text-secondary)',
                    }}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Theme */}
        <section className={sectionClass} style={sectionStyle}>
          <div className="flex items-center gap-2 mb-4">
            <Palette size={16} style={{ color: 'var(--text-tertiary)' }} strokeWidth={1.5} />
            <h3 className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
              默认主题
            </h3>
          </div>

          <div className="flex gap-3">
            {([
              { key: 'light' as const, label: '亮色', desc: '浅色背景，适合白天阅读' },
              { key: 'sepia' as const, label: '护眼', desc: '暖黄色，减少蓝光' },
              { key: 'dark' as const, label: '暗色', desc: '深色背景，适合夜间' },
            ]).map(t => (
              <button
                key={t.key}
                onClick={() => update('theme', t.key)}
                className="flex-1 text-left p-4 rounded-xl transition-all duration-150 cursor-pointer"
                style={{
                  backgroundColor: settings.theme === t.key ? 'var(--accent-subtle)' : 'var(--surface-alt)',
                  border: settings.theme === t.key ? '1px solid var(--accent)' : '1px solid transparent',
                }}
              >
                <div className="text-sm font-medium mb-0.5" style={{ color: 'var(--text-primary)' }}>
                  {t.label}
                </div>
                <div className="text-xs" style={{ color: 'var(--text-tertiary)' }}>
                  {t.desc}
                </div>
              </button>
            ))}
          </div>
        </section>

        {/* Page mode */}
        <section className={sectionClass} style={sectionStyle}>
          <div className="flex items-center gap-2 mb-4">
            <BookOpen size={16} style={{ color: 'var(--text-tertiary)' }} strokeWidth={1.5} />
            <h3 className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
              默认翻页模式
            </h3>
          </div>

          <div className="flex gap-3">
            {([
              { key: 'scroll' as PageMode, label: '滚动', desc: '连续滚动，适合快速浏览' },
              { key: 'single' as PageMode, label: '单页', desc: '一页一页翻，沉浸式阅读' },
              { key: 'double' as PageMode, label: '双页', desc: '双页并排，像翻书一样' },
            ]).map(pm => (
              <button
                key={pm.key}
                onClick={() => update('pageMode', pm.key)}
                className="flex-1 text-left p-4 rounded-xl transition-all duration-150 cursor-pointer"
                style={{
                  backgroundColor: settings.pageMode === pm.key ? 'var(--accent-subtle)' : 'var(--surface-alt)',
                  border: settings.pageMode === pm.key ? '1px solid var(--accent)' : '1px solid transparent',
                }}
              >
                <div className="text-sm font-medium mb-0.5" style={{ color: 'var(--text-primary)' }}>
                  {pm.label}
                </div>
                <div className="text-xs" style={{ color: 'var(--text-tertiary)' }}>
                  {pm.desc}
                </div>
              </button>
            ))}
          </div>
        </section>

        {/* About */}
        <section className={sectionClass} style={sectionStyle}>
          <div className="flex items-center gap-2 mb-4">
            <Monitor size={16} style={{ color: 'var(--text-tertiary)' }} strokeWidth={1.5} />
            <h3 className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
              关于
            </h3>
          </div>
          <div className="text-xs space-y-1" style={{ color: 'var(--text-tertiary)' }}>
            <p>小说阅读器 v1.0</p>
            <p>支持 TXT / EPUB 格式</p>
            <p className="mt-2">
              快捷键：← → 翻页 · Space 下一页 · Ctrl+B 书签 · Ctrl+滚轮 调字号
            </p>
          </div>
        </section>
      </div>
    </div>
  )
}
