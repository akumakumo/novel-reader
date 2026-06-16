# 小说阅读器

> AI 辅助编程项目 · Claude Code

本地桌面小说阅读器，支持 TXT 和 EPUB 格式。离线可用，无需联网。

## 功能

- **书架管理** — 导入、搜索、删除书籍，支持拖拽添加
- **TXT 章节解析** — 自动识别「第X章/回」等中文章节标题，GBK 编码兼容
- **EPUB 完整支持** — 章节解析、封面提取、文内图片渲染
- **三种阅读模式** — 连续滚动 / 单页翻页 / 双页翻页（左右对开）
- **阅读进度** — 自动保存当前章节和位置，关闭后恢复
- **书签** — 添加、删除、跳转书签
- **主题切换** — 浅色 / 羊皮纸 / 深色
- **字号调节** — Ctrl + 滚轮（14-28px）
- **键盘快捷键** — 方向键翻页/切章，空格翻页，Ctrl+B 添加书签

## 技术栈

Electron · React 19 · TypeScript · Tailwind CSS 4 · Vite 8 · Framer Motion

## 开发

```bash
# 安装依赖
npm install

# 启动开发（Vite + Electron 窗口）
npm run dev

# 构建
npm run build

# 构建 Windows 便携版
npm run exe
```

构建产物：`release/NovelReader.exe`

## 项目结构

```
├── electron/
│   ├── main.ts          # Electron 主进程，窗口管理 + IPC
│   └── preload.js       # contextBridge 暴露安全 API
├── src/
│   ├── lib/
│   │   ├── parser.ts    # TXT 章节解析
│   │   ├── epub.ts      # EPUB 解析（JSZip，图片 base64 内联）
│   │   ├── store.ts     # 书架/进度/书签持久化（IPC → JSON）
│   │   └── pagination.ts
│   ├── components/      # React UI 组件
│   ├── types.ts         # 全局类型定义
│   ├── App.tsx          # 根组件，页面路由
│   └── main.tsx         # React 入口
├── index.html
└── package.json
```

## 数据

所有数据（书架、阅读进度、书签、设置）存储在本地 JSON 文件，位于 Electron 用户数据目录，不会上传到任何服务器。
