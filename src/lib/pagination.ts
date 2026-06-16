import type { Chapter } from '../types'

export interface Page {
  chapterIndex: number
  startOffset: number   // 当前页起始滚动位置 (scrollTop)
  endOffset: number     // 当前页结束滚动位置
  pageNumber: number
  totalPages: number
}

/**
 * 模拟分页：给定容器高度和字号，估算每页能装多少内容。
 * 使用字符级测量 + 滚动模拟。
 */
export function paginateChapter(
  chapter: Chapter,
  chapterIndex: number,
  containerHeight: number,
  containerWidth: number,
  fontSize: number,
  lineHeight: number,
): { pages: number; pageHeight: number } {
  // 粗略估算：每行字符数、每页行数
  // 中文字符宽度 ≈ fontSize
  const charsPerLine = Math.floor(containerWidth / fontSize) - 2 // 留 padding
  const linesPerPage = Math.floor(containerHeight / (fontSize * lineHeight)) - 2

  if (charsPerLine <= 0 || linesPerPage <= 0) {
    return { pages: 1, pageHeight: containerHeight }
  }

  // 统计内容中的段落和换行
  const paragraphs = chapter.content.split('\n')
  let totalLines = 0
  for (const p of paragraphs) {
    if (p.trim() === '') {
      totalLines += 1 // 空行
    } else {
      totalLines += Math.ceil(p.length / charsPerLine) + 0 // +0 是段落间换行已算在 split 里
    }
  }

  const pages = Math.max(1, Math.ceil(totalLines / linesPerPage))
  const pageHeight = containerHeight

  return { pages, pageHeight }
}

/**
 * 将 scrollOffset 转换为页码
 */
export function scrollToPage(
  scrollOffset: number,
  pageHeight: number,
  totalPages: number,
): number {
  return Math.min(totalPages, Math.floor(scrollOffset / pageHeight) + 1)
}

/**
 * 将页码转换为 scrollOffset
 */
export function pageToScroll(page: number, pageHeight: number): number {
  return (page - 1) * pageHeight
}

/**
 * 模拟一个章节的页面边界（用 offset 列表表示每页起始位置）
 * 更精确的做法需要在渲染后测量，这里用估算
 */
export function estimatePageOffsets(
  content: string,
  containerWidth: number,
  containerHeight: number,
  fontSize: number,
  lineHeight: number,
): number[] {
  const charsPerLine = Math.floor((containerWidth - 40) / fontSize) // 40px padding
  const linePixelHeight = fontSize * lineHeight
  const linesPerPage = Math.floor((containerHeight - 60) / linePixelHeight) // 60px margin

  if (charsPerLine <= 0 || linesPerPage <= 0) return [0]

  const paragraphs = content.split('\n')
  const offsets: number[] = [0]
  let currentLine = 0

  for (const p of paragraphs) {
    if (p.trim() === '') {
      currentLine += 1
      continue
    }
    const lineCount = Math.ceil(p.length / charsPerLine)
    currentLine += lineCount
  }

  const totalLines = currentLine
  const totalPages = Math.max(1, Math.ceil(totalLines / linesPerPage))

  for (let i = 1; i <= totalPages; i++) {
    offsets.push(i * containerHeight)
  }

  return offsets
}
