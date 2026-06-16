import type { Chapter } from '../types'

// 章节标题正则：匹配"第X章"、"第X节"、"第X回"等
const CHAPTER_RE = /^[  \t]*第[一二三四五六七八九十百千\d]+[章节回卷集部篇].*/gm
// 卷/部/集等大标题
const VOLUME_RE = /^[  \t]*第[一二三四五六七八九十百千\d]+[卷部集篇].*/gm
// 前言/序/楔子/尾声/后记
const SPECIAL_RE = /^[  \t]*(前言|序[言章]?|楔子|引子|尾声|后记|番外|附录|后话).*/gm

export function parseTxtChapters(text: string): Chapter[] {
  if (!text.trim()) return [{ index: 0, title: '正文', content: '' }]

  // 先合并所有可能的章节标记
  const matches: { pos: number; title: string; isVolume: boolean }[] = []

  // 用 exec 循环匹配
  let m: RegExpExecArray | null
  const re = new RegExp(
    /^[ \t]*(第[一二三四五六七八九十百千\d]+[卷部集篇])|(第[一二三四五六七八九十百千\d]+[章节回])|(前言|序[言章]?|楔子|引子|尾声|后记|番外|附录|后话)/,
    'gm'
  )
  while ((m = re.exec(text)) !== null) {
    const title = m[0].trim()
    const isVolume = /[卷部集篇]$/.test(title)
    matches.push({ pos: m.index, title, isVolume })
  }

  if (matches.length === 0) {
    return [{ index: 0, title: '正文', content: text.trim() }]
  }

  const chapters: Chapter[] = []

  // 如果第一个匹配前有内容，作为前言
  if (matches[0].pos > 0) {
    const pre = text.slice(0, matches[0].pos).trim()
    if (pre.length > 50) {
      chapters.push({ index: 0, title: '前言', content: pre })
    }
  }

  for (let i = 0; i < matches.length; i++) {
    const start = matches[i].pos
    const end = i < matches.length - 1 ? matches[i + 1].pos : text.length
    const content = text.slice(start, end).trim()
    // 去掉内容开头的标题行
    const lines = content.split('\n')
    const body = lines.slice(1).join('\n').trim()

    chapters.push({
      index: chapters.length,
      title: matches[i].title,
      content: body,
    })
  }

  return chapters
}

export function extractParagraphs(text: string): string[] {
  return text
    .split(/\n\s*\n/)
    .map(p => p.replace(/\s+/g, '').trim())
    .filter(p => p.length > 0)
}
