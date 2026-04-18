# Media-Hand Agent 指南

## 项目概述

Media-Hand 是一个多平台社交媒体内容爬虫工具，基于 **TypeScript + Playwright** 构建，支持**抖音**和**小红书**两大平台。核心能力包括：关键词搜索、内容详情获取、创作者主页抓取、评论采集、媒体下载、视频语音转录（SiliconFlow API）。

## 技术栈

- **语言**: TypeScript (ESM)
- **运行时**: Node.js + tsx
- **浏览器自动化**: Playwright (Chromium)
- **CLI 框架**: Commander.js
- **语音转录**: SiliconFlow API (SenseVoiceSmall 模型) + Python 脚本
- **签名算法**: 抖音 a_bogus (VM沙箱 + 页面注入)、小红书 X-S/X-T/x-S-Common (Playwright 页面执行 mnsv2)

## 项目结构

```
media-hand/
├── src/
│   ├── cli.ts                    # CLI 入口，定义 search/link/creator/follow 四个命令
│   ├── config.ts                 # 全局配置，AppOptions 默认值与合并逻辑
│   ├── types.ts                  # 抖音相关类型定义（AwemeRaw, CommentRaw, AppOptions 等）
│   ├── xhs-types.ts              # 小红书相关类型定义（XhsAppOptions, XhsNoteSaveItem 等）
│   ├── platforms/
│   │   ├── douyin.ts             # 抖音爬虫主类 DouYinCrawler
│   │   ├── douyin-client.ts      # 抖音 API 客户端 DouyinApiClient
│   │   ├── xhs.ts                # 小红书爬虫主类 XhsCrawler
│   │   └── xhs-client.ts         # 小红书 API 客户端 XhsApiClient
│   ├── store/
│   │   ├── cookie-jar.ts         # 抖音 Cookie 持久化（Playwright BrowserContext）
│   │   ├── xhs-cookie-jar.ts     # 小红书 Cookie 持久化
│   │   ├── recorder.ts           # 抖音已爬记录（防重复）
│   │   ├── xhs-recorder.ts       # 小红书已爬记录
│   │   ├── douyin-store.ts       # 抖音数据转换 + JSON/媒体存储
│   │   ├── xhs-store.ts          # 小红书数据转换 + JSON/媒体存储
│   │   └── output-store.ts       # 统一输出层：文案.txt 生成（含元数据+视频文案+评论区）
│   └── utils/
│       ├── douyin-help.ts        # 抖音签名（a_bogus）、URL 解析、webid 生成
│       ├── xhs-help.ts           # 小红书签名（X-S/X-T/x-S-Common/mnsv2）、URL 解析
│       └── transcriber.ts        # 视频转录调度（调用 Python 脚本）+ 文案校正
├── scripts/
│   └── transcribe.py             # SiliconFlow API 语音转录脚本
├── libs/
│   └── douyin.js                 # 抖音签名 JS（VM 沙箱执行）
├── data/                         # 运行时数据目录
│   ├── cookies/                  # 登录 Cookie 存储
│   ├── record/                   # 已爬记录
│   ├── douyin/json/              # 抖音 JSON 数据
│   └── xhs/json/                 # 小红书 JSON 数据
└── output/                       # 最终输出目录
    ├── douyin/{id}/文案.txt       # 抖音内容文案（元数据+视频文案+评论）
    └── xhs/{id}/文案.txt          # 小红书内容文案
```

## 核心架构

### 双平台对称设计

抖音和小红书采用对称的架构模式：

| 职责 | 抖音 | 小红书 |
|------|------|--------|
| 爬虫主类 | `DouYinCrawler` | `XhsCrawler` |
| API 客户端 | `DouyinApiClient` | `XhsApiClient` |
| 数据转换 | `douyin-store.ts` (toContentItem/toCommentItem/toCreatorItem) | `xhs-store.ts` (toNoteItem/toCommentItem/toCreatorItem) |
| Cookie 管理 | `CookieJar` | `XhsCookieJar` |
| 去重记录 | `Recorder` | `XhsRecorder` |
| 类型定义 | `types.ts` | `xhs-types.ts` |

### 数据流

```
CLI 命令 → Crawler.run() → launch(启动浏览器+登录)
  → doSearch/doLink/doCreator/doFollow
    → ApiClient (HTTP 请求 + 签名)
      → Store (数据转换 + JSON 持久化)
      → OutputStore (文案.txt 生成)
      → MediaStore (图片/视频下载)
      → Transcriber (视频语音转录 → 写入文案.txt)
```

### 签名机制

- **抖音**: `a_bogus` 参数，优先通过 VM 沙箱执行 `libs/douyin.js`，失败则通过 Playwright 页面执行 `window.bdms.init._v[2].p[42]`
- **小红书**: `X-S` / `X-T` / `x-S-Common` 三个请求头，通过 Playwright 页面调用 `window.mnsv2()` 获取 x3 值，再在 Node 侧拼装签名

### 输出格式

每个内容以 `{id}/文案.txt` 形式输出，包含：
1. 元数据区（标题、作者、类型、标签、互动数据、IP属地、链接）
2. `=== 视频文案 ===` 区（SiliconFlow 转录 + 文案校正）
3. `=== 评论区 ===` 区（评论内容、IP、点赞数）

## CLI 命令

```bash
# 搜索
npm run start -- search -p douyin -k "关键词1,关键词2" -l 15 --max-pages 5
npm run start -- search -p xhs -k "关键词" --sort popularity_descending --note-type 1

# 指定链接/ID
npm run start -- link -p douyin -i "视频ID或URL"
npm run start -- link -p xhs -i "笔记URL(含xsec_token)"

# 创作者
npm run start -- creator -p douyin -u "创作者URL或sec_uid"
npm run start -- creator -p xhs -u "创作者主页URL(含xsec_token)"

# 关注监控（仅抖音）
npm run start -- follow -u "创作者URL" --video-limit 7
```

### 通用选项

- `--no-comments` / `--no-sub-comments` / `--no-media`: 禁用评论/子评论/媒体下载
- `--sleep <sec>`: 爬取间隔（默认 2 秒）
- `--concurrency <n>`: 最大并发（默认 1）
- `--headless`: 无头模式
- `--save-path <dir>`: 自定义数据保存路径

## 开发规范

### 代码风格

- TypeScript ESM，所有导入使用 `.js` 后缀
- 不添加注释
- 类私有成员使用 `private` 修饰符
- 异步操作统一使用 `async/await`
- 文件命名：kebab-case（`douyin-client.ts`）
- 类命名：PascalCase（`DouYinCrawler`）
- 函数/变量命名：camelCase

### 新增平台检查清单

如需添加新平台（如 B站、微博），需创建以下文件：
1. `src/platforms/{platform}.ts` — 爬虫主类
2. `src/platforms/{platform}-client.ts` — API 客户端
3. `src/store/{platform}-store.ts` — 数据转换 + 存储
4. `src/store/{platform}-cookie-jar.ts` — Cookie 管理
5. `src/store/{platform}-recorder.ts` — 去重记录
6. `src/{platform}-types.ts` — 类型定义
7. `src/utils/{platform}-help.ts` — 签名/URL 解析
8. 在 `cli.ts` 中注册新命令

### 关键约束

- **登录依赖**: 两个平台均需登录态，首次运行需手动扫码登录，Cookie 会持久化到 `data/cookies/`
- **反爬签名**: 所有 API 请求必须携带平台签名参数，签名逻辑依赖 Playwright 页面环境
- **并发控制**: 使用内部 `Semaphore` 类限制并发请求数
- **去重机制**: `Recorder` / `XhsRecorder` 记录已爬 ID，避免重复采集
- **环境变量**: `SILICONFLOW_API_KEY` 用于视频转录，可设于 `.env` 文件
- **外部依赖**: `ffmpeg` 用于大视频音频提取，`python3` + `requests` 用于转录脚本

### 构建与运行

```bash
npm run build          # TypeScript 编译
npm run start          # 运行 CLI（tsx 直接执行）
npm run search         # 快捷搜索命令
npm run detail         # 快捷详情命令
npm run creator        # 快捷创作者命令
npm run follow         # 快捷关注命令
```

### 数据存储路径

- JSON 数据: `data/{platform}/json/{prefix}_{date}.json`
- 媒体文件: `data/{platform}/images|videos/{id}/`
- 输出文案: `output/{platform}/{id}/文案.txt`
- Cookie: `data/cookies/{platform}.json`
- 去重记录: `data/record/crawled_{platform}.json`
