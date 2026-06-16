import JSZip from 'jszip'
import type { Chapter } from '../types'

interface EpubMetadata {
  title: string
  author: string
  coverPath: string | null
}

const STRIP_RE = /<style[^>]*>[\s\S]*?<\/style>|<script[^>]*>[\s\S]*?<\/script>|<[^>]+>/gi
// 仅剥离 script/style，保留其余 HTML（用于图片替换后仍可渲染）
const SANITIZE_RE = /<script[^>]*>[\s\S]*?<\/script>|<style[^>]*>[\s\S]*?<\/style>/gi
const ENTITY_RE = /&[a-zA-Z]+;/g
const WS_RE = /\s*\n\s*/g

// 实体解码映射（常见 HTML 实体）
const entities: Record<string, string> = {
  '&nbsp;': ' ', '&lt;': '<', '&gt;': '>', '&amp;': '&', '&quot;': '"',
  '&apos;': "'", '&copy;': '©', '&reg;': '®', '&mdash;': '—', '&ndash;': '–',
  '&ldquo;': '“', '&rdquo;': '”', '&lsquo;': '‘', '&rsquo;': '’',
  '&hellip;': '…', '&middot;': '·', '&bull;': '•',
}

function decodeEntities(text: string): string {
  return text.replace(ENTITY_RE, m => entities[m] || m)
}

function stripHtml(html: string): string {
  const stripped = html
    .replace(STRIP_RE, '')
    .replace(WS_RE, '\n')
  return decodeEntities(stripped)
    .split('\n')
    .map(l => l.trim())
    .filter(l => l.length > 0)
    .join('\n\n')
}

export async function parseEpub(filePath: string): Promise<{
  metadata: EpubMetadata
  chapters: Chapter[]
  coverBase64: string | null
}> {
  const base64 = await window.electronAPI.readBase64(filePath)
  if (!base64) throw new Error('无法读取 EPUB 文件')

  const zip = await JSZip.loadAsync(base64, { base64: true })

  // 1. 读取 container.xml 获取 OPF 路径
  const containerFile = zip.file('META-INF/container.xml')
  if (!containerFile) throw new Error('无效的 EPUB：缺少 container.xml')

  const containerXml = await containerFile.async('string')
  const opfMatch = containerXml.match(/full-path="([^"]+\.opf)"/)
  if (!opfMatch) throw new Error('无效的 EPUB：找不到 OPF 路径')
  const opfPath = opfMatch[1]

  // 2. 解析 OPF
  const opfFile = zip.file(opfPath)
  if (!opfFile) throw new Error(`无效的 EPUB：找不到 ${opfPath}`)

  const opfXml = await opfFile.async('string')
  const opfDir = opfPath.includes('/') ? opfPath.replace(/\/[^/]+$/, '') : ''

  // 提取 metadata
  const titleMatch = opfXml.match(/<dc:title[^>]*>([^<]+)<\/dc:title>/)
  const authorMatch = opfXml.match(/<dc:creator[^>]*>([^<]+)<\/dc:creator>/)
  const metadata: EpubMetadata = {
    title: titleMatch?.[1]?.trim() ?? '未知书名',
    author: authorMatch?.[1]?.trim() ?? '未知作者',
    coverPath: null,
  }

  // 找封面
  const coverMeta = opfXml.match(/<meta[^>]*name="cover"[^>]*content="([^"]+)"/)
  let coverId = coverMeta?.[1]
  if (!coverId) {
    const coverItem = opfXml.match(/id="(cover[^"]*)"/i)
    coverId = coverItem?.[1]
  }

  // 解析 manifest
  const manifestItems: Record<string, { href: string; mediaType: string }> = {}
  const manifestRe = /<item[^>]*>/g
  let mi: RegExpExecArray | null
  while ((mi = manifestRe.exec(opfXml)) !== null) {
    const idMatch = mi[0].match(/id="([^"]+)"/)
    const hrefMatch = mi[0].match(/href="([^"]+)"/)
    const typeMatch = mi[0].match(/media-type="([^"]+)"/)
    if (idMatch && hrefMatch) {
      manifestItems[idMatch[1]] = {
        href: hrefMatch[1],
        mediaType: typeMatch?.[1] ?? '',
      }
    }
  }

  // 提取封面图片
  let coverBase64: string | null = null
  if (coverId && manifestItems[coverId]) {
    const coverHref = resolvePath(opfDir, manifestItems[coverId].href)
    const coverFile = zip.file(coverHref)
    if (coverFile) {
      const coverBuf = await coverFile.async('uint8array')
      coverBase64 = uint8ToBase64(coverBuf, manifestItems[coverId].mediaType)
    }
  }

  // 如果没找到封面 ID，尝试找 cover 开头的文件
  if (!coverBase64) {
    const coverKeys = Object.keys(manifestItems).filter(k =>
      k.toLowerCase().startsWith('cover') && manifestItems[k].mediaType.startsWith('image/')
    )
    if (coverKeys.length > 0) {
      const coverHref = resolvePath(opfDir, manifestItems[coverKeys[0]].href)
      const coverFile = zip.file(coverHref)
      if (coverFile) {
        const coverBuf = await coverFile.async('uint8array')
        coverBase64 = uint8ToBase64(coverBuf, manifestItems[coverKeys[0]].mediaType)
      }
    }
  }

  // 3. 解析 spine
  const spineIds: string[] = []
  const spineRe = /<itemref[^>]*idref="([^"]+)"/g
  let si: RegExpExecArray | null
  while ((si = spineRe.exec(opfXml)) !== null) {
    spineIds.push(si[1])
  }

  // 4. 按 spine 顺序读取内容
  const chapters: Chapter[] = []
  let chapterIndex = 0
  // 先检测是否有明显的章节内部标记
  let globalChapterIndex = 0

  for (const id of spineIds) {
    const item = manifestItems[id]
    if (!item) continue

    const href = resolvePath(opfDir, item.href)
    const file = zip.file(href)
    if (!file) continue

    const html = await file.async('string')
    const text = stripHtml(html)
    if (!text.trim()) continue

    // 章节文件所在目录，用于解析图片相对路径
    const chapterDir = href.includes('/') ? href.replace(/\/[^/]+$/, '') : ''
    // 提取图片转 base64，保留 HTML 结构（仅去掉 script/style）
    const htmlWithImages = await processChapterImages(
      html.replace(SANITIZE_RE, ''),
      chapterDir,
      opfDir,
      zip,
    )

    // 检测这个文件内部是否有章节标题
    const subChapters = splitByChapterHeadings(text)
    if (subChapters.length > 1) {
      const htmlParts = splitHtmlByTitles(htmlWithImages, subChapters.map(s => s.title))
      for (let i = 0; i < subChapters.length; i++) {
        chapters.push({
          index: globalChapterIndex++,
          title: subChapters[i].title,
          content: subChapters[i].content,
          htmlContent: htmlParts[i] || undefined,
        })
      }
    } else {
      // 尝试从 HTML 中提取标题
      const titleFromHtml = extractTitle(html) ?? `第${globalChapterIndex + 1}章`
      chapters.push({
        index: globalChapterIndex++,
        title: titleFromHtml,
        content: text,
        htmlContent: htmlWithImages,
      })
    }
    chapterIndex++
  }

  return { metadata, chapters, coverBase64 }
}

function resolvePath(base: string, href: string): string {
  if (!base) return decodeURIComponent(href)
  // 处理相对路径
  const parts = base.split('/')
  for (const seg of href.split('/')) {
    if (seg === '..') parts.pop()
    else if (seg !== '.') parts.push(seg)
  }
  return decodeURIComponent(parts.join('/'))
}

function findFile(zip: JSZip, path: string): JSZip.JSZipObject | null {
  const exact = zip.file(path)
  if (exact) return exact
  // 大小写不敏感 fallback
  const lower = path.toLowerCase()
  const found = Object.keys(zip.files).find(k => k.toLowerCase() === lower && !zip.files[k].dir)
  return found ? zip.file(found) : null
}

async function processChapterImages(
  html: string,
  chapterDir: string,
  opfDir: string,
  zip: JSZip,
): Promise<string> {
  // 匹配 <img src> 和 <image href / xlink:href>（SVG），支持引号和无引号值
  const imgRe = /<(?:img\s[^>]*?src|image\s[^>]*?(?:xlink:)?href)\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)[^>]*>/gi
  const replacements: { from: string; to: string }[] = []

  let m: RegExpExecArray | null
  while ((m = imgRe.exec(html)) !== null) {
    const quoted = m[1]                           // "pic.jpg" 或 'pic.jpg'
    const src = quoted.replace(/^['"]|['"]$/g, '') // pic.jpg
    if (src.startsWith('data:')) continue

    const cleanSrc = src.split('?')[0].split('#')[0]

    // 优先从章节所在目录解析，失败则从 OPF 目录解析，再失败则大小写不敏感查找
    let imgPath = resolvePath(chapterDir, cleanSrc)
    let imgFile = findFile(zip, imgPath)
    if (!imgFile && opfDir) {
      imgPath = resolvePath(opfDir, cleanSrc)
      imgFile = findFile(zip, imgPath)
    }
    if (!imgFile) continue

    const buf = await imgFile.async('uint8array')
    const ext = imgPath.split('.').pop()?.toLowerCase() ?? 'jpg'
    const mimeMap: Record<string, string> = {
      jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png',
      gif: 'image/gif', webp: 'image/webp', svg: 'image/svg+xml', bmp: 'image/bmp',
    }
    replacements.push({
      from: quoted,
      to: `"${uint8ToBase64(buf, mimeMap[ext] ?? 'image/jpeg')}"`,
    })
  }

  let result = html
  for (const { from, to } of replacements) {
    result = result.split(from).join(to)
  }
  return result
}

function splitHtmlByTitles(html: string, titles: string[]): string[] {
  if (titles.length <= 1) return [html]

  // 在 HTML 中按章节标题位置拆分
  const parts: string[] = []
  let searchFrom = 0

  for (let i = 0; i < titles.length; i++) {
    if (i === titles.length - 1) {
      parts.push(html.slice(searchFrom).trim())
      break
    }
    const nextTitle = titles[i + 1]
    const pos = html.indexOf(nextTitle, searchFrom + titles[i].length)
    if (pos === -1) {
      parts.push(html.slice(searchFrom).trim())
      searchFrom = html.length
    } else {
      // 向前找最近的 < 标签开头
      const before = html.slice(searchFrom, pos)
      const tagStart = before.lastIndexOf('<')
      const cutAt = tagStart !== -1 ? searchFrom + tagStart : pos
      parts.push(html.slice(searchFrom, cutAt).trim())
      searchFrom = cutAt
    }
  }

  return parts
}

function splitByChapterHeadings(text: string): { title: string; content: string }[] {
  const re = /(第[一二三四五六七八九十百千\d]+[章节回卷])\s*\S*/g
  const matches: { pos: number; title: string }[] = []
  let m: RegExpExecArray | null
  while ((m = re.exec(text)) !== null) {
    matches.push({ pos: m.index, title: m[0].trim() })
  }

  if (matches.length <= 1) {
    return [{ title: '', content: text }]
  }

  const result: { title: string; content: string }[] = []
  for (let i = 0; i < matches.length; i++) {
    const start = matches[i].pos
    const end = i < matches.length - 1 ? matches[i + 1].pos : text.length
    // 去掉内容开头的标题行
    const fullContent = text.slice(start, end)
    const lines = fullContent.split('\n')
    const body = lines.slice(1).join('\n').trim()
    result.push({ title: matches[i].title, content: body })
  }
  return result
}

function extractTitle(html: string): string | null {
  const m = html.match(/<title[^>]*>([^<]+)<\/title>/i)
  if (m) return m[1].trim()
  const h1 = html.match(/<h1[^>]*>([^<]+)<\/h1/i)
  if (h1) return h1[1].trim()
  return null
}

function uint8ToBase64(buf: Uint8Array, mimeType: string): string {
  let binary = ''
  for (let i = 0; i < buf.length; i++) {
    binary += String.fromCharCode(buf[i])
  }
  return `data:${mimeType};base64,${btoa(binary)}`
}
