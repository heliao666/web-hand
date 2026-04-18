# media-hand-2.0

多平台数据爬虫 Skill，基于 Playwright + TypeScript 实现，支持**抖音**和**小红书**两个平台，每个平台支持搜索、详情、创作者模式（抖音额外支持关注模式）。

## 何时使用

当用户需要以下操作时调用此 skill：
- 抓取抖音/小红书搜索结果（内容、评论、媒体下载）
- 获取指定视频/笔记详情和评论
- 获取创作者主页信息和内容列表
- 监控创作者新内容（关注模式，仅抖音）
- 任何涉及抖音/小红书数据采集的需求

关键词：抖音爬虫、小红书爬虫、douyin crawler、xhs crawler、搜索抖音、搜索小红书、抓取视频、抓取笔记、获取评论、创作者数据

## 项目位置

源码目录：`/Users/peiminhuang/vibe_coding/media_hand/media-hand/`

## 技术栈

- **运行时**: Node.js (ESM)
- **浏览器自动化**: Playwright (Chromium)
- **语言**: TypeScript (tsx 直接运行)
- **CLI**: commander
- **签名**: douyin.js (a_bogus VM沙箱签名) / mnsv2 (XHS X-S/X-T签名)

## 架构

```
Playwright (浏览器) → 签名(a_bogus/mnsv2) → fetch(HTTP API请求) → JSON文件存储
```

核心流程：
1. Playwright 启动 Chromium 浏览器
2. 导航到目标网站，加载已保存的 cookies（含 httpOnly）
3. 检测登录状态，未登录则等待手动登录
4. 登录后保存 cookies，构建签名
5. 使用 Node.js fetch 发送 HTTP API 请求
6. 解析响应数据，转换为标准存储格式，写入 JSON 文件
7. API 失败时自动回退（如 XHS detail 回退到 HTML 页面解析）

## 文件结构

```
media-hand/
├── package.json              # 项目配置
├── tsconfig.json             # TypeScript 配置
├── libs/douyin.js            # a_bogus 签名库
└── src/
    ├── types.ts              # 抖音类型定义
    ├── xhs-types.ts          # 小红书类型定义
    ├── config.ts             # 配置管理 (configure/cfg)
    ├── cli.ts                # CLI 入口 (-p douyin/xhs)
    ├── platforms/
    │   ├── douyin.ts         # DouYinCrawler 核心爬虫
    │   ├── douyin-client.ts  # DouyinApiClient HTTP API 客户端
    │   ├── xhs.ts            # XhsCrawler 核心爬虫
    │   └── xhs-client.ts     # XhsApiClient HTTP API 客户端
    ├── store/
    │   ├── douyin-store.ts   # 抖音 JSON 数据存储 + 媒体下载
    │   ├── xhs-store.ts      # 小红书 JSON 数据存储 + 媒体下载
    │   ├── recorder.ts       # 抖音增量记录
    │   ├── xhs-recorder.ts   # 小红书增量记录
    │   ├── cookie-jar.ts     # 抖音 Cookie 管理
    │   └── xhs-cookie-jar.ts # 小红书 Cookie 管理
    └── utils/
        ├── douyin-help.ts    # 抖音 URL 解析 + a_bogus 签名
        └── xhs-help.ts      # 小红书 URL 解析 + X-S/X-T 签名
```

## 使用方式

```bash
cd /Users/peiminhuang/vibe_coding/media_hand/media-hand

# ===== 抖音 =====
# 搜索
npx tsx src/cli.ts search -p douyin -k "关键词" [选项]

# 视频详情
npx tsx src/cli.ts detail -p douyin -i "视频ID或URL" [选项]

# 创作者
npx tsx src/cli.ts creator -p douyin -u "sec_user_id" [选项]

# 关注模式
npx tsx src/cli.ts follow -u "sec_user_id" [选项]

# ===== 小红书 =====
# 搜索
npx tsx src/cli.ts search -p xhs -k "关键词" [选项]

# 笔记详情（推荐提供完整URL含xsec_token）
npx tsx src/cli.ts detail -p xhs -i "笔记URL或ID" [选项]

# 创作者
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

## 数据输出

### 抖音

数据保存在 `data/douyin/json/` 目录下，文件名格式：`{类型}_{日期}.json`

**内容数据** (search_contents_YYYY-MM-DD.json):
```json
{
  "aweme_id": "7596899707046169865",
  "aweme_type": "0",
  "title": "视频标题",
  "desc": "视频描述",
  "create_time": 1768791063,
  "user_id": "67447552545",
  "sec_uid": "MS4wLjABAAAA...",
  "nickname": "用户昵称",
  "avatar": "头像URL",
  "liked_count": "3521",
  "collected_count": "645",
  "comment_count": "1109",
  "share_count": "458",
  "ip_location": "IP属地",
  "last_modify_ts": 1776273721000,
  "aweme_url": "https://www.douyin.com/video/7596899707046169865",
  "video_download_url": "视频下载URL",
  "source_keyword": "搜索关键词"
}
```

**评论数据** (search_comments_YYYY-MM-DD.json):
```json
{
  "comment_id": "7600691498451078434",
  "create_time": 1776268065,
  "ip_location": "广东",
  "aweme_id": "7596899707046169865",
  "content": "评论内容",
  "nickname": "评论者昵称",
  "sub_comment_count": "5",
  "like_count": 100,
  "parent_comment_id": "0"
}
```

### 小红书

数据保存在 `data/xhs/json/` 目录下，文件名格式：`{类型}_{日期}.json`

**笔记数据** (search_contents_YYYY-MM-DD.json):
```json
{
  "note_id": "68ac6157000000001b03d3db",
  "type": "video",
  "title": "咖啡师Vlog｜我是一个吃苦耐劳的享乐主义者",
  "desc": "#vlog[话题]# #咖啡师日常[话题]#",
  "video_url": "",
  "time": 1756127575000,
  "last_update_time": 1756127576000,
  "user_id": "5e186d51000000000100a1ed",
  "nickname": "薯到叁",
  "avatar": "头像URL",
  "liked_count": "3541",
  "collected_count": "643",
  "comment_count": "167",
  "share_count": "744",
  "ip_location": "",
  "image_list": "",
  "tag_list": "vlog,咖啡师日常",
  "last_modify_ts": 1776307921201,
  "note_url": "https://www.xiaohongshu.com/explore/68ac6157000000001b03d3db",
  "source_keyword": "咖啡",
  "xsec_token": "ABsc1oPepiFYdPqY_CDjdHVEEMTYjMv4WKIUsh_ZPRvzk="
}
```

**评论数据** (search_comments_YYYY-MM-DD.json):
```json
{
  "comment_id": "评论ID",
  "create_time": "创建时间",
  "ip_location": "IP属地",
  "note_id": "笔记ID",
  "content": "评论内容",
  "user_id": "用户ID",
  "nickname": "评论者昵称",
  "sub_comment_count": 5,
  "like_count": 100,
  "parent_comment_id": "父评论ID",
  "pictures": ""
}
```

## 核心 API 端点

### 抖音

| 端点 | 用途 |
|------|------|
| `/aweme/v1/web/general/search/single/` | 关键词搜索 |
| `/aweme/v1/web/aweme/detail/` | 视频详情 |
| `/aweme/v1/web/comment/list/` | 评论列表 |
| `/aweme/v1/web/comment/list/reply/` | 子评论列表 |
| `/aweme/v1/web/user/profile/other/` | 用户资料 |
| `/aweme/v1/web/aweme/post/` | 用户视频列表 |

### 小红书

| 端点 | 用途 |
|------|------|
| `/api/sns/web/v1/search/notes` | 关键词搜索 (POST) |
| `/api/sns/web/v1/feed` | 笔记详情 (POST) |
| `/api/sns/web/v2/comment/page` | 评论列表 (GET) |
| `/api/sns/web/v2/comment/sub/page` | 子评论列表 (GET) |
| `/api/sns/web/v1/user/selfinfo` | 登录状态检测 (GET) |
| `/api/sns/web/v1/user_posted` | 用户笔记列表 (GET) |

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
- detail 模式需要 xsec_token 才能通过 API 获取笔记详情
- 无 xsec_token 时 API 返回 code=-1，此时自动回退到 HTML 页面解析
- **推荐**：detail 模式提供完整 URL（含 xsec_token），如 `https://www.xiaohongshu.com/explore/{noteId}?xsec_token=xxx&xsec_source=pc_search`

### 增量抓取
- `Recorder` 类记录已抓取的 ID
- 抖音数据存储在 `data/record/crawled_douyin.json`，小红书存储在 `data/record/crawled_xhs.json`
- 搜索时自动跳过已抓取的内容

### 并发控制
- 内置 `Semaphore` 类控制最大并发数
- 默认并发为 1（避免触发反爬）
- 可通过 `--concurrency` 参数调整

### API 回退机制
- XHS detail 模式：API 失败(code=-1)时自动回退到 `getNoteByIdFromHtml`
- HTML 回退通过 Playwright `page.goto()` 导航到笔记页面，解析 `__INITIAL_STATE__` 中的数据
- 兼容驼峰命名(noteDetailMap/interactInfo)和下划线命名(note_detail_map/interact_info)

## 注意事项

1. **首次运行需要手动登录**：程序会打开 Chrome 浏览器，等待用户扫码登录
2. **登录态有效期**：cookies 有效期有限，过期后需重新登录
3. **频率控制**：默认 2 秒间隔，过快可能触发风控
4. **数据格式兼容**：输出格式与 Python MediaCrawler 完全匹配
5. **媒体下载**：视频保存为 MP4，图片保存为 JPEG，按 ID 分目录
6. **XHS xsec_token**：detail 模式建议提供完整 URL 含 xsec_token，否则可能无法获取完整数据
7. **XHS 验证码**：API 返回 471/461 状态码表示触发验证码，需手动处理
