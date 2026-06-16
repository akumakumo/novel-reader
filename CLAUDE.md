# novel-reader

本地桌面小说阅读器，支持 TXT/EPUB。Electron + React + TypeScript + Tailwind。

## 命令
- `npm run dev` — 启动开发（Vite + Electron 窗口）
- `npm run build` — 构建
- `npm run exe` — 构建 Windows 便携版（electron-builder portable）
- `npm run preview` — Vite 预览

## 结构
- `electron/main.ts` — Electron 主进程，窗口创建 + IPC handlers
- `electron/preload.js` — contextBridge 暴露 electronAPI
- `src/` — 渲染进程（React UI）
- `src/lib/parser.ts` — TXT 章节解析（正则匹配「第X章/回」+ GBK 回退）
- `src/lib/epub.ts` — EPUB 解析（JSZip，图片转 base64 内联）
- `src/lib/store.ts` — 书架/进度/书签 CRUD（通过 IPC 读写 JSON）
- `src/lib/pagination.ts` — 分页估算
- `src/components/` — BookshelfPage / ReaderPage / SettingsPage / SideNav / Sidebar / BookCard / ReaderSettings

## 数据与通信
- 持久化走 IPC → `app.getPath('userData')/reader-data.json`，不是 localStorage
- IPC channel 命名：`store:get|set|delete|all`、`dialog:openFile`、`file:readText|readBase64|info`、`window:toggleFullscreen`
- 文件编码：UTF-8 优先，失败回退 GBK
- EPUB 图片：解析时将 `<img src>` 替换为 base64 data URI，HTML 结构保留用于富文本渲染

## 阅读模式
- `scroll` — 连续滚动（默认）
- `single` — 单页翻页（JS 测量引擎分页）
- `double` — 双页翻页（左右对开）

## 快捷键
- 翻页模式：← → PageUp PageDown 空格
- 滚动模式：← → PageUp PageDown 空格切章，↑ ↓ 微调滚动
- Ctrl+滚轮 — 调整字号（14-28）
- Ctrl+B — 添加书签

## 约定
- 中文注释，英文代码
- 组件用函数式 + hooks
- 类型定义集中在 types.ts
- 渲染进程不直接调 ipcRenderer，统一走 preload 暴露的 electronAPI
