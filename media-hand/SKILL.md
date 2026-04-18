# media-hand-2.0

多平台数据爬虫 Skill，基于 Playwright + TypeScript 实现，支持**抖音**和**小红书**两个平台，每个平台支持搜索、链接、创作者模式（抖音额外支持关注模式）。

## 何时使用

当用户需要以下操作时调用此 skill：
- 抓取抖音/小红书搜索结果（内容、评论、媒体下载）
- 通过链接/ID获取指定视频/笔记详情和评论
- 获取创作者主页信息和内容列表
- 监控创作者新内容（关注模式，仅抖音）
- 视频语音转录（SiliconFlow API）
- 任何涉及抖音/小红书数据采集的需求

关键词：抖音爬虫、小红书爬虫、douyin crawler、xhs crawler、搜索抖音、搜索小红书、抓取视频、抓取笔记、获取评论、创作者数据、视频转录

## 项目位置

源码目录：`/Users/peiminhuang/vibe_coding/media_hand/media-hand/`

## 技术栈

- **运行时**: Node.js (ESM)
- **浏览器自动化**: Playwright (Chromium)
- **语言**: TypeScript (tsx 直接运行)
- **CLI**: commander
- **签名**: douyin.js (a_bogus VM沙箱签名) / mnsv2 (XHS X-S/X-T签名)
- **语音转录**: SiliconFlow API (FunAudioLLM/SenseVoiceSmall)

## 架构

```
Playwright (浏览器) → 签名(a_bogus/mnsv2) → fetch(HTTP API请求) → JSON文件存储
                                                          ↓
                                              output/{platform}/{id}/
                                              ├── video.mp4
                                              └── 文案.txt (元数据+视频文案+评论区)
```

核心流程：
1. Playwright 启动 Chromium 浏览器
2. 导航到目标网站，加载已保存的 cookies（含 httpOnly）
3. 检测登录状态，未登录则等待手动登录
4. 登录后保存 cookies，构建签名
5. 使用 Node.js fetch 发送 HTTP API 请求
6. 解析响应数据，转换为标准存储格式，写入 JSON 文件
7. API 失败时自动回退（如 XHS link 回退到 HTML 页面解析）
8. 视频下载后调用 SiliconFlow 转录，生成矫正文案

## 文件结构

```
media-hand/
├── .env                       # SiliconFlow API Key
├── .gitignore                 # Git 忽略规则
├── README.md                  # 项目文档
├── agent.md                   # Agent 开发指南
├── SKILL.md                   # Skill 定义文件
├── package.json               # 项目配置
├── tsconfig.json              # TypeScript 配置
├── libs/douyin.js             # a_bogus 签名库
├── scripts/transcribe.py      # SiliconFlow 转录脚本
└── src/
    ├── types.ts               # 抖音类型定义
    ├── xhs-types.ts           # 小红书类型定义
    ├── config.ts              # 配置管理 (configure/cfg)
    ├── cli.ts                 # CLI 入口 (-p douyin/xhs)
    ├── platforms/
    │   ├── douyin.ts          # DouYinCrawler 核心爬虫
    │   ├── douyin-client.ts   # DouyinApiClient HTTP API 客户端
    │   ├── xhs.ts             # XhsCrawler 核心爬虫
    │   └── xhs-client.ts      # XhsApiClient HTTP API 客户端
    ├── store/
    │   ├── douyin-store.ts    # 抖音 JSON 数据存储 + 媒体下载
    │   ├── xhs-store.ts       # 小红书 JSON 数据存储 + 媒体下载
    │   ├── output-store.ts    # 统一输出层（文案.txt 生成）
    │   ├── recorder.ts        # 抖音增量记录
    │   ├── xhs-recorder.ts    # 小红书增量记录
    │   ├── cookie-jar.ts      # 抖音 Cookie 管理
    │   └── xhs-cookie-jar.ts  # 小红书 Cookie 管理
    └── utils/
        ├── douyin-help.ts     # 抖音 URL 解析 + a_bogus 签名
        ├── xhs-help.ts        # 小红书 URL 解析 + X-S/X-T 签名
        └── transcriber.ts     # 视频转录调度 + 文案校正
```

## 使用方式

```bash
cd /Users/peiminhuang/vibe_coding/media_hand/media-hand

# ===== 抖音 =====
npx tsx src/cli.ts search -p douyin -k "关键词" [选项]
npx tsx src/cli.ts link -p douyin -i "视频ID或URL" [选项]
npx tsx src/cli.ts creator -p douyin -u "sec_user_id" [选项]
npx tsx src/cli.ts follow -u "sec_user_id" [选项]

# ===== 小红书 =====
npx tsx src/cli.ts search -p xhs -k "关键词" [选项]
npx tsx src/cli.ts link -p xhs -i "笔记URL或ID" [选项]
npx tsx src/cli.ts creator -p xhs -u "用户ID或URL" [选项]
```

### 通用选项

| 选项 | 默认值 | 说明 |
|------|--------|------|
| `-p, --platform` | douyin | 平台选择: douyin 或 xhs |
| `--no-comments` | 开启 | 禁用评论抓取 |
| `--no-sub-comments` | 关闭 | 禁用子评论抓取 |
| `--no-media` | 开启 | 禁用媒体下载 |
| `--sleep <sec>` | 2 | 抓取间隔秒数 |
| `--concurrency <n>` | 1 | 最大并发数 |
| `--headless` | false | 无头模式运行 |
| `--save-path <dir>` | ./data | 自定义数据保存路径 |

### 搜索选项

| 选项 | 默认值 | 说明 |
|------|--------|------|
| `-k, --keywords` | 必填 | 逗号分隔的搜索关键词 |
| `-l, --limit` | 15 | 每个关键词最大结果数 |
| `--start-page` | 1 | 起始页码 |
| `--max-pages` | 5 | 最大搜索页数 |
| `--publish-time` | 0 | 时间过滤 (0=不限 1=1天 7=1周 180=6月) — 抖音 |
| `--sort` | general | 排序: general/popularity_descending/time_descending — 小红书 |
| `--note-type` | 0 | 笔记类型: 0=全部 1=视频 2=图文 — 小红书 |

### 关注选项（仅抖音）

| 选项 | 默认值 | 说明 |
|------|--------|------|
| `--video-limit` | 7 | 每次检查最大视频数 |
| `--comment-limit` | 10 | 每个视频最大评论数 |

## Output 输出格式

每个内容在 `output/{platform}/{id}/` 目录下生成：

```
output/
├── douyin/{aweme_id}/
│   ├── video.mp4          # 下载的视频
│   └── 文案.txt            # 完整文案
└── xhs/{note_id}/
    ├── video.mp4          # 下载的视频（视频笔记）
    ├── 000.jpg ~ NNN.jpg  # 下载的图片（图文笔记）
    └── 文案.txt            # 完整文案
```

### 文案.txt 格式

```
标题: 视频标题
作者: 作者昵称
类型: 视频
#标签: 标签1, 标签2
点赞: 1234  收藏: 567  评论: 89  转发: 45
IP属地: 北京
发布时间: 2024/1/1 12:00:00
作品链接: https://www.douyin.com/video/7xxxxxxxxx

=== 视频文案 ===
（SiliconFlow 自动转录并校正后的文字内容）

=== 评论区 ===

用户A: 评论内容
  [北京] 赞12

  └ 用户B: 回复内容
    [上海] 赞3
```

## 关键实现细节

### Cookie 管理
- 使用 Playwright `context.cookies()` / `context.addCookies()` 原生 API
- 完美支持 httpOnly cookies（sessionid, passport_csrf_token, web_session 等）
- 抖音 cookies 保存到 `data/cookies/douyin.json`，小红书保存到 `data/cookies/xhs.json`
- 下次运行自动加载，无需重复登录

### 抖音 a_bogus 签名
- 优先使用 VM 沙箱执行 `libs/douyin.js`（无需浏览器交互，速度快）
- VM 沙箱失败时回退到 `page.evaluate()` 执行页面内签名函数
- 签名函数：`sign_datail`（普通请求）/ `sign_reply`（评论回复请求）

### 小红书 X-S/X-T 签名
- 通过 `page.evaluate()` 调用 `window.mnsv2(signStr, md5Str)` 获取 x3Value
- 构建 X-S (XYS_ + base64)、X-T (时间戳)、x-S-Common (base64 payload)
- 签名依赖浏览器环境中的 mnsv2 函数和 localStorage 中的 b1 值

### 小红书 xsec_token
- xsec_token 是小红书的安全令牌，搜索结果中每个笔记都有对应的 xsec_token
- link 模式需要 xsec_token 才能通过 API 获取笔记详情
- 无 xsec_token 时 API 返回 code=-1，此时自动回退到 HTML 页面解析
- **推荐**：link 模式提供完整 URL（含 xsec_token）

### 视频语音转录
- 使用 SiliconFlow API 的 FunAudioLLM/SenseVoiceSmall 模型
- 视频超过 50MB 时，先用 ffmpeg 提取 MP3 音频再调用 API
- 自动校正：去除语气词（嗯、啊、呃）、修正重复词、清理标点
- 转录结果写入文案.txt 的 `=== 视频文案 ===` 区

### API 回退机制
- XHS link 模式：API 失败(code=-1)时自动回退到 `getNoteByIdFromHtml`
- HTML 回退通过 Playwright `page.goto()` 导航到笔记页面，解析 `__INITIAL_STATE__` 中的数据
- 兼容驼峰命名(noteDetailMap/interactInfo)和下划线命名(note_detail_map/interact_info)

## 环境要求

| 依赖 | 安装命令 |
|------|---------|
| Node.js 18+ | `brew install node` |
| Playwright Chromium | `npx playwright install chromium` |
| ffmpeg | `brew install ffmpeg` |
| Python 3 + requests | `pip3 install requests` |
| SiliconFlow API Key | `.env` 文件中配置 `SILICONFLOW_API_KEY` |

## 注意事项

1. **首次运行需要手动登录**：程序会打开 Chrome 浏览器，等待用户扫码登录
2. **登录态有效期**：cookies 有效期有限，过期后需重新登录
3. **频率控制**：默认 2 秒间隔，过快可能触发风控
4. **XHS xsec_token**：link 模式建议提供完整 URL 含 xsec_token，否则可能无法获取完整数据
5. **XHS 验证码**：API 返回 471/461 状态码表示触发验证码，需手动处理
6. **XHS creator**：创作者笔记列表 API 需要 xsec_token，建议提供完整主页 URL
